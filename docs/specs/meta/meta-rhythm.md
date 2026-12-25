# meta-rhythm — Tide Chart: Together Days and gentle rituals

Kind: kit · Size: L · Priority: 1 · Depends on: `meta-voice` (`@/core/copy`), `meta-economy` (`@/core/rewards`)
Lives in `src/kits/meta-rhythm/` · Public face re-exported by the platform as **`@/core/days`**

Read with `docs/BRIEF.md` and `docs/specs/meta/_overview.md` (decisions D2, D3, D4, D11, D12; sections 6.3, 7.2,
7.6, 8.2, 8.4, 13) **and with `docs/PLATFORM.md` sections 6, 11 and 16, which win over the overview**. Where this spec adds to the 6.3 sketch, the additions are listed in section 11.5 so the
overview owner can note them. Nothing in the sketch is removed or changed in meaning.

---

## 1. Summary and fantasy

The Raft has a tide instead of a streak. This kit decides what "today" is for each partner, records that a
partner dropped by, lights a shell when both did, and keeps one number that only ever grows: **Together Days**.
Around that it offers three small rituals for two: the daily **Paw Hold** (press a paw pad for two seconds; your
print glows until theirs joins), the weekly **Tide Goal** (one pooled number, three marks, no split), and a
visible end of the day (**all tucked in**).

Why it matters for two: in a two-person app a broken streak has a culprit. Here nothing can break. Absence is
drawn as calm sand, a break is one tap with no reason asked, and the only thing the chart ever says about the
pair is "you were both here".

---

## 2. Modes and two-player model

Everything in this kit is **shared state, asynchronous by default**, with one optional realtime flourish.

| Piece | Model | What partner A does | What partner B sees | If the partner is away |
|---|---|---|---|---|
| Day stamp | shared state | Does any meaningful thing; the feature calls `stampDay`. | Today's shell goes from sand to half-lit (if B has not been in) or pearl-lit (if B has). No name, no time. | The shell is half-lit. Shells, features and A's own rewards are unaffected. |
| Both-in day | async pair, date-bound | Nothing extra. The second stamp for a date label completes it. | Shell lights, Together Days ticks up, one Pearl lands in the shared purse. | Never happens for that label; nothing is shown as missed. |
| Paw Hold | async pair, not date-bound, live flourish | Holds the pad for 2 s; a print glows. | A's print glowing on B's pad, whenever B next looks, today or in three days. B holds; paws meet. | A's print simply waits. A can hold again tomorrow to "keep it warm". |
| Tide Goal | pooled shared state | Anything that stamps or finishes a shared game. | One pooled number rising past three marks. Never who added what. | Tier 1 (4 points) is reachable by one partner alone. |
| Ashore | individual switch, visible | One tap, picks a length up to 14 days. | A small suitcase badge on A's otter and "ashore until Friday". | Everything works solo. The chart draws those days as neutral "ashore" shells. |
| Pace | private | Picks Light, Regular or Lots. | Nothing. | Not applicable. |
| Tucked in | individual, lightly visible | Finishes the today set, reaches the Shell ceiling, or taps "That's me for today". | A's otter may be drawn asleep by home. When both are tucked in, the otters float holding paws. | A's day still ends cleanly. |
| Gentle tally | helper | A feature bumps a named tally. | A cumulative total and "days taken part"; no run length. | Totals never fall. |

Realtime: one ephemeral channel (`meta-rhythm.paw`) carries "pad is down / up" so each phone can show the other
partner's pad shimmering while both are holding. No state depends on the channel. If it is missing, late or
dropped, the Paw Hold still completes through synced documents.

Offline: stamps, tuck-in, pace, ashore and tally bumps are plain merges and atomic increments, written
optimistically and queued. The three compare-and-set steps (Together Days count, Paw Hold resolution, Tide Goal
tier) need the server; they are retried by a reconcile loop when the phone is back in signal. A member never sees
an error for any of this; at most the pad says the print is "saved on this phone".

Solo float (no partner yet): every piece works. Shells are half-lit, Together Days stays at 0 with a welcoming
caption, a print waits for the partner's first hold, and Tide Goal tier 1 is reachable.

---

## 3. Public API (`@/core/days`)

### 3.1 Platform surface

The kit touches the platform only through one adapter file (`platform.ts`).

| Need | Use |
|---|---|
| Server time | `now()` from `@/core/sdk`. |
| Identity | `useSession()` / `useMembers()` (non-hook code reads the last value the host stored); `useSpace().createdAt`. |
| Time zones | A `Member` has no zone, so this kit keeps `meta-rhythm.zones/{memberId}` (5.9): each phone writes its own IANA name on start and on resume, only when it changed. |
| Documents | `db.get/load/list/subscribe/merge/inc`; compare-and-set is `{ ifRev }` on `set`, or `db.update(coll, id, fn)`, which retries conflicts itself. Both reject with `OfflineError` offline. `{ private: true }` on create. There are no range subscriptions: subscribe to the whole of `meta-rhythm.days` (about 365 tiny documents a year) and filter. |
| Channel, presence | `channel('meta-rhythm.paw')`, `usePresence()`. |
| Effects, prefs | `sfx`, `haptics`, `celebrate`, `useReducedMotion` from `@/core/fx`; `usePref`, `getPref`, `setPref` from `@/core/prefs`. |
| Rewards | `@/core/rewards`. Until that facade exists, a local stub returning zero receipts, so the kit can be built and tested. |

`day.today()` and `streaks` of `@/core/services` are **not** used: that day turns at midnight and those streaks can
break. "Together Days" is this kit's number only.

### 3.2 Day keys and day maths (pure unless noted)

```ts
export type DayKey = string;                                    // 'YYYY-MM-DD', member-local, 04:00 rollover

/** Pure. Wall-clock date in `timeZone` at `ms`; if the wall-clock hour is < 4, the previous date. */
export function dayKeyAt(ms: number, timeZone: string): DayKey;

/** Uses server time and the member's stored zone. Defaults: me, now. */
export function localDay(memberId?: MemberId, atMs?: number): DayKey;
export function useLocalDay(): DayKey;                          // my day; re-renders at my rollover

export function isoWeekOf(day: DayKey): string;                 // 'YYYY-Www' (ISO 8601, Monday start)
export function daysOfIsoWeek(week: string): DayKey[];          // 7 keys, Monday first
export function addDays(day: DayKey, n: number): DayKey;        // label arithmetic, no zones involved
export function diffDays(a: DayKey, b: DayKey): number;         // a - b in whole days
export function weekdayOf(day: DayKey): 0 | 1 | 2 | 3 | 4 | 5 | 6;  // 0 = Monday
```

### 3.3 Stamps, chart, Together Days

```ts
export type StampKind = 'care' | 'ritual' | 'play' | 'tool' | 'quest';

/**
 * "I did one meaningful thing today." Idempotent per member per DayKey; safe to call on every qualifying action.
 * `together: true` marks that a co-op or shared game was finished today (one Tide Goal point per day).
 * Resolves when the local write is queued; never rejects for network reasons.
 */
export function stampDay(kind: StampKind, moduleId: string, opts?: { together?: boolean }): Promise<void>;

export type DayMark = 'both' | 'one' | 'none' | 'ashore';

export interface ChartDay {
  day: DayKey;
  mark: DayMark;
  isToday: boolean;
  before: boolean;                                              // earlier than the Raft's first day
}
export function useTideChart(): {
  days: ChartDay[];                                             // exactly 7, oldest first, last is my today
  togetherDays: number;
  nextMilestone: number;                                        // 10, 25, 50, 100, 200, 365, 730, ...
  loading: boolean;
};

/** Counts only, never identities. For seasons, recap and keepsakes. */
export interface DayRecord {
  day: DayKey;
  stamps: 0 | 1 | 2;
  both: boolean;
  pawHold: boolean;                                             // a hold was completed on this day
  game: boolean;
  ashore: boolean;                                              // either partner was ashore
  mark: DayMark;
}
export function useDayRecords(from: DayKey, to: DayKey): DayRecord[];          // inside the loaded window
export function fetchDayRecords(from: DayKey, to: DayKey): Promise<DayRecord[]>; // any range, one-off read
export function useTogetherDays(): number;
export function myDaysSinceLastStamp(): number | null;          // private to me; for the welcome-back cards
```

### 3.4 Paw Hold

```ts
export type PawPadState = 'open' | 'theirs-waiting' | 'mine-waiting' | 'complete';

export function usePawHold(): {
  mine: boolean;            // I have used today's hold
  theirs: boolean;          // a partner print is on the pad (waiting for me, or part of today's hold)
  complete: boolean;        // my hold today met a partner print
  live: boolean;            // both pads are being held right now (channel)
  press(): Promise<void>;   // commit my hold; the pad calls this after 2 s; also the accessible path
  // additions
  state: PawPadState;
  canPress: boolean;        // false once I have held today
  metToday: boolean;        // a hold completed during my today (even if my print was from an earlier day)
  partnerHolding: boolean;  // partner's pad is down right now
  pending: boolean;         // my hold is saved on this phone and not yet on the Raft
  holds: number;            // lifetime completed holds
};
```

### 3.5 Tide Goal, ashore, pace, tuck-in

```ts
export function useTideGoal(week?: string): {
  week: string;                                                 // default: ISO week of my today
  points: number;                                               // pooled, 0..28
  tiers: readonly [number, number, number];                     // [4, 9, 16]
  reached: 0 | 1 | 2 | 3;
  // additions
  open: boolean;                                                // false until the unlock rule opens it
  next: number | null;                                          // next mark, null after the third
  range: { from: DayKey; to: DayKey };                          // Monday..Sunday, for a dated caption
};

export function useAshore(memberId?: MemberId): {
  ashore: boolean;
  until?: DayKey;                                               // last ashore day, inclusive
  set(days: number | null): Promise<void>;                      // 1..14 from today, or null = I'm back. Mine only.
  // additions
  from?: DayKey;
  backOn?: DayKey;                                              // until + 1
};
export function isAshore(memberId: MemberId): boolean;          // non-hook
export function sharedLoopsPaused(): boolean;                   // true while either partner is ashore
export function shouldHoldAppNotice(kind: string): boolean;     // see 4.8; asked by the kit that sends the notice

export type Pace = 'light' | 'regular' | 'lots';
export function usePace(): [Pace, (p: Pace) => void];           // private to me, default 'regular'
export function paceCounts(p: Pace): { todayItems: 3 | 4 | 5; suggestedGoals: 2 | 3 | 5 };

export type TuckReason = 'set-done' | 'ceiling' | 'manual';
export function useTuckedIn(): {
  tuckedIn: boolean;
  tuckIn(why?: TuckReason): Promise<void>;                      // default 'manual'; idempotent per day
  // additions
  partnerTuckedIn: boolean;
  bothTuckedIn: boolean;
};
```

### 3.6 Gentle tally

```ts
export interface GentleTally {
  total: number;                                                // cumulative, never decreases
  daysTakenPart: number;                                        // distinct days with at least one bump
  last7: DayMark[];                                             // oldest first; see 4.10 for 'me' vs 'raft'
  bump(n?: number): Promise<void>;                              // default 1; n >= 1
}
/** scope: '<module-id>.<name>', lower-case letters, digits, dots and dashes, at most 40 characters. */
export function useTally(scope: string, who?: 'me' | 'raft'): GentleTally;     // default 'raft'
export function bumpTally(scope: string, who?: 'me' | 'raft', n?: number): Promise<void>;  // non-hook
```

### 3.7 Events and ports

The kit may not import notify, feed, keepsakes or seasons (see the dependency graph). Others listen with `onRhythm`;
outgoing calls go through ports that **work by default** (table below). `configureRhythm` replaces them in tests.

```ts
export type RhythmEvent =
  | { type: 'rollover'; day: DayKey }
  | { type: 'stamp'; day: DayKey; first: boolean }                              // mine, local
  | { type: 'both-in'; day: DayKey; togetherDays: number; receipt?: RewardReceipt }
  | { type: 'milestone'; n: number; day: DayKey }
  | { type: 'paw-complete'; pairId: string; live: boolean; receipt?: RewardReceipt }
  | { type: 'tide-tier'; week: string; tier: 1 | 2 | 3 }
  | { type: 'ashore'; memberId: MemberId; ashore: boolean; until?: DayKey }
  | { type: 'tucked'; day: DayKey; why: TuckReason };                           // mine, local
export function onRhythm<T extends RhythmEvent['type']>(
  type: T, cb: (e: Extract<RhythmEvent, { type: T }>) => void,
): () => void;                                                                  // returns unsubscribe

export interface RhythmPorts {
  toast?(t: { title: string; body?: string; link?: DeepLink; icon?: IconSpec }): void;       // notify.toast
  postFeed?(p: { kind: string; line: string; actors: MemberId[] | 'raft';
                 weight?: 1 | 2 | 3; dedupeKey?: string; link?: DeepLink }): void;            // feed.post
  notifyPartner?(n: { kind: string; title: string; body?: string; link: DeepLink;
                      tag?: string; actionable?: boolean }): void;                            // notify.send, cls 'partner'
  resolveNotice?(tag: string): void;                                                          // notify.resolve
  restRewards?(day: DayKey): void;                                                            // see 4.9
}
export function configureRhythm(ports: RhythmPorts): void;      // overrides the defaults one by one
```

| Port | Default |
|---|---|
| `toast` | `toast(title, { icon, action })` from `@/core/ui` |
| `postFeed` | `activity.post({ feature: 'meta-rhythm', text, icon, link, together: actors === 'raft', key: dedupeKey })` from `@/core/services`; `text` is the predicate form in 7.3 |
| `notifyPartner` | `notify.partner({ feature: 'meta-rhythm', title, body, link, kind: 'gift', key: 'meta-rhythm:' + tag })` |
| `resolveNotice` | `notify.clear('meta-rhythm:' + tag)` |
| `restRewards` | no-op (the economy kit exports no such call in v1) |

The service store is the one Bottle Post and the Wake read, so nothing is lost by not importing them. `link` is `'/'`
for every item (the pad lives on Home).

### 3.8 Components

| Component | Props | Renders |
|---|---|---|
| `TideChart` | `{ compact?: boolean }` | Seven shells, oldest left, today right with a thin ring. Full: 36 px shells, weekday initials under each, the Together Days caption. Compact: 20 px shells, no text. Tap opens `TideChartSheet` (legend and the "nothing to lose" paragraph). Loading: seven soft sand shells, no shimmer loop longer than 1.2 s. |
| `TogetherDays` | `{ size?: 'sm' \| 'lg' }` | `sm`: a pill, pearl icon and number. `lg`: big number, "Together Days", and "Next keepsake at N." No dates, no rate. Solo float and zero states use the captions in 6.2. |
| `PawHoldPad` | `{ size?: number }` (default 144) | The circular paw pad with its hold ring, prints and caption (4.5). Minimum 96. |
| `TideGoalCard` | none | Card with a wave line rising past three buoys at 4, 9 and 16, the pooled number, "Next mark at N." and the week as dates ("Mon 21 to Sun 27 Dec"). Renders `null` while `open` is false. |
| `AshoreBadge` | `{ memberId: MemberId }` | Nothing when not ashore. Otherwise a small suitcase pill "ashore until Fri". Tap: a two-line popover (6.5). |
| `AshoreSheet` | `{ open: boolean; onClose(): void }` | The one-tap away sheet (4.8). Mounted by home and settings. |
| `PacePicker` | `{ onDone?(): void }` | Three large radio cards (4.9). Mounted by settings and onboarding. |
| `TuckInButton` | `{ variant?: 'chip' \| 'row' }` | "That's me for today". Becomes a quiet "Tucked in" label after use. |
| `RhythmHost` | none | Mounted once above the router by this kit's `shell.ts` (`app.overlay`). No visible UI except the milestone sheet. Runs rollover, reconcile, the ceiling watcher, the paw channel and ceremonies (4.11). |

### 3.9 Usage examples

A feature at a natural milestone (see overview 8.2):

```ts
import { stampDay } from '@/core/days';

await rewards.grant({ key: 'play.finish', moduleId: 'word-ladder', sourceId: matchId });
await rewards.pairHalf({ key: 'pair.play', pairId: matchId, moduleId: 'word-ladder' });
await stampDay('play', 'word-ladder', { together: true });   // both partners took part in this match
```

A solo action:

```ts
await stampDay('care', 'pet-checkin');
```

Home:

```tsx
<TideChart compact />
<PawHoldPad size={128} />
<TideGoalCard />
{setDone && <AutoTuck />}   // home calls useTuckedIn().tuckIn('set-done') once its today set is complete
<TuckInButton variant="chip" />
```

A feature that wants "how often" without a streak:

```tsx
const t = useTally('us-question.answered', 'raft');
// "Answered together on 41 days" -> t.daysTakenPart ; never "current run"
await t.bump();
```

Shell wiring (`src/kits/meta-rhythm/shell.ts`, owned by this kit):

```ts
export default defineShell({
  id: 'meta-rhythm',
  blocks: { 'app.overlay': [{ id: 'rhythm-host', load: () => import('./components/RhythmHost') }] },
});
```

`meta-home` places the chart, the pad and the Tide Goal card. Until it does, `dev/demo.html` shows them all.

A fake for other kits' tests ships as `src/kits/meta-rhythm/fake.ts` (`createFakeDays({ today, tz })`): the same
exports backed by in-memory maps and a settable clock.

---

## 4. Rules and mechanics

All numbers live in `config.ts` (section 5.10).

### 4.1 Day keys

1. A member's **DayKey** is the wall-clock date in that member's time zone, except that between 00:00 and 03:59:59
   wall-clock the DayKey is the previous date. Implementation: `Intl.DateTimeFormat('en-US', { timeZone, hourCycle:
   'h23', year, month, day, hour })`, `formatToParts`, then subtract one day if `hour < 4`. This is a wall-clock
   rule, so it stays at 04:00 on daylight-saving days (do not subtract four hours from the instant).
2. Time comes from `now()`. My zone is always the device zone; the partner's comes from `meta-rhythm.zones`. Fallbacks
   for the partner: my zone, then `'UTC'`. An invalid zone name is treated as missing.
3. Formatter instances are cached per zone.
4. `useLocalDay` schedules one timer for the next 04:00 wall-clock, recomputes on fire, on `visibilitychange` to
   visible and when my zone changes, and emits `rollover` when the label changes. If the label has not
   changed when the timer fires, it retries in 60 s.
5. Travel: if my zone changes, my label may jump forward or step back. Nothing special happens. Every write is
   idempotent per label, so stepping back to a label I have already used simply shows that day as it was; a label
   skipped by flying east is drawn like any other quiet day.
6. `isoWeekOf` is ISO 8601: weeks start on Monday; week 1 is the week containing the first Thursday. The week of a
   stamp is the week of its label.

Reference vectors (unit tests):

| Instant (UTC) | Zone | DayKey |
|---|---|---|
| 2026-03-10T03:59:59Z | Europe/London | 2026-03-09 |
| 2026-03-10T04:00:00Z | Europe/London | 2026-03-10 |
| 2026-07-04T07:59:00Z | America/New_York | 2026-07-03 |
| 2026-07-04T08:00:00Z | America/New_York | 2026-07-04 |
| 2026-12-31T18:59:00Z | Asia/Tokyo | 2026-12-31 |
| 2026-12-31T19:00:00Z | Asia/Tokyo | 2027-01-01 |
| 2026-03-08T07:59:00Z (spring-forward day) | America/New_York | 2026-03-07 |
| 2026-03-08T08:00:00Z | America/New_York | 2026-03-08 |
| 2026-11-01T08:59:00Z (fall-back day) | America/New_York | 2026-10-31 |
| 2026-11-01T09:00:00Z | America/New_York | 2026-11-01 |
| 2026-05-05T22:29:00Z | Asia/Kolkata | 2026-05-05 |
| 2026-05-05T22:30:00Z | Asia/Kolkata | 2026-05-06 |

| DayKey | ISO week |
|---|---|
| 2025-12-29 (Mon) | 2026-W01 |
| 2026-01-01 (Thu) | 2026-W01 |
| 2026-12-27 (Sun) | 2026-W52 |
| 2026-12-28 (Mon) | 2026-W53 |
| 2027-01-03 (Sun) | 2026-W53 |
| 2027-01-04 (Mon) | 2027-W01 |
| 2024-12-30 (Mon) | 2025-W01 |
| 2021-01-03 (Sun) | 2020-W53 |

### 4.2 Stamps

1. A stamp means "this member did one meaningful thing on this DayKey". Qualifying actions are deliberately easy:
   any check-in, one goal, one turn, one answer, one note, one finished game, one list edit, one scene. Each
   feature decides where to call `stampDay`; the rule of thumb is "wherever you would call `rewards.grant`".
2. Not a stamp: opening the app, viewing a screen, a quick touch, the Paw Hold itself (it has its own Pearl), and
   anything in conflict or repair tools (D11: never pay for arguing well). Private features such as a journal may
   stamp, because the shared record holds no kind, no module id and no time.
3. `stampDay(kind, moduleId, opts)` does, in order:
   1. `D = localDay(me)`. If an in-memory set says I already stamped `D` (and `opts.together` adds nothing new),
      return at once.
   2. Merge into `meta-rhythm.days/{D}`: `{ day: D, stamps: { [me]: true } }`, plus `game: true` when
      `opts.together` is set. Merges on different members' keys never conflict.
   3. Atomic increments on my private document (`kinds.{kind}`, and `health.days` on the first stamp of `D`), and
      `lastStampDay = D`.
   4. `rewards.pairHalf({ key: 'pair.day', pairId: 'day:' + D, moduleId: 'meta-rhythm' })`. This is my half of the
      both-in pair for label `D`. The economy pays one Pearl (and the both-in Bond XP) when the second half lands,
      on the day it lands, at most once per pair.
   5. Emit `stamp` and ask the reconcile loop to run.
4. `kind` and `moduleId` never leave the member's private document.
5. `together: true` is for a finished co-op game or a versus or async match that both partners took part in. It
   sets the day's game flag once; calling it again the same day changes nothing.

### 4.3 Both-in days and Together Days

1. Day `D` is **both-in** when `meta-rhythm.days/{D}.stamps` holds `true` for both members. Each partner's stamp
   was written while that partner's own DayKey was `D`, so two partners 14 hours apart can complete `D` more than
   a day apart in real time, and never have to be awake at once.
2. **Together Days** is the number of both-in days, ever. It is stored in `meta-rhythm.state/raft` as a month map
   of bit masks (`both['2026-12']`, bit `d - 1` for day-of-month `d`) with `togetherDays` kept equal to the total
   number of set bits. Setting a bit twice changes nothing, so the count is exact however many times both phones
   try.
3. Counting step (run by the reconcile loop on either phone, for every loaded day that is both-in and whose bit is
   not set): compare-and-set (`db.update`) the state document to the same document with the bit set, `togetherDays`
   recomputed, `firstBothDay` and `lastBothDay` updated, and, if the new count is a milestone, `milestones[n] =
   { day: D, at: now() }`. On conflict: re-read and try again (at most 4 tries, then leave it for the next
   run). On offline: leave it for the next run.
4. The Pearl for the day is the economy's `pair.day`, not this step. The two are independent and both idempotent,
   so a crash between them loses nothing.
5. **Milestones**: 10, 25, 50, 100, 200, 365, then every further 365 (730, 1095, ...). The phone that wins the
   counting step calls `rewards.grant({ key, moduleId: 'meta-rhythm', sourceId: String(n) })` with key
   `milestone.days.<n>` for the first six and `milestone.days.year` after that (the economy's config rows; any other
   key throws in development), then merges `milestones[n].paid = true`. Healing: any milestone without `paid` is
   granted again by the reconcile loop on either phone; the economy treats the repeat as a duplicate.
6. Late arrivals: a stamp made offline keeps the label it was made under. If it syncs days later and completes a
   both-in day, the day is counted then, the chart (if the day is still in view) lights, and the Pearl lands on
   the day of arrival, subject to the economy's daily Pearl ceiling ("resting").
7. Together Days never decreases. Deleting a member's data is the settings kit's business and is out of scope.

### 4.4 Tide Chart

1. Seven entries: my today and the six labels before it, oldest first.
2. Mark for a day, in this order of precedence:

   | Condition | Mark | Drawn as |
   |---|---|---|
   | Both members stamped | `both` | Pearl-lit shell: full glow, a small pearl inside. |
   | Otherwise, either member was ashore that day | `ashore` | Sand shell with a tiny suitcase tag. Neutral colour. |
   | Otherwise, exactly one stamp | `one` | Half-lit shell: the lower half glows. |
   | Otherwise | `none` | Plain sand shell. Complete-looking, not hollow, not dashed. |

3. The half-lit shell is lit bottom-up in the app's neutral accent. It is never split left and right and never
   uses a partner's colour, so it cannot be read as "whose half".
4. Today's shell has a thin ring. A `none` today reads as open, not as empty: same sand shell, ring only.
5. Days before the Raft existed (`before: true`) are drawn as faint outlines with no label.
6. No shell is ever red, crossed, cracked or greyed. Shells roll off the left edge with no animation of loss; the
   row simply shows a different seven days tomorrow.
7. The chart and every API in this kit expose **counts, never identities**. No screen, hook or record says which
   partner the "one" was.
8. Accessibility labels: "{weekday}: both of you were in" / "one visit" / "a quiet day" / "ashore", with
   "today" appended for the last shell.

### 4.5 Paw Hold

**The gesture.** The pad is a circle of at least 96 px. Pointer down starts a ring that fills in 2,000 ms. Release
before it fills, or moving more than 24 px outside the pad's edge, cancels: the ring drains in 300 ms, nothing is
recorded and there is no penalty. At 2,000 ms the hold commits (calls `press()`), whether or not the finger is
still down. One hold per member per own DayKey (`canPress`).

**Whose print meets whose.** A print is not bound to a date. One Raft document (`meta-rhythm.state/paw`) holds at
most one waiting print. `press()` resolves against it with compare-and-set, using this pure reducer:

```ts
resolvePress(state, { by, day, at }):
  if state.seen[by] >= day            -> 'already'   (no change)
  if state.waiting == null            -> 'opened'    waiting = { by, day, at, pairId: 'paw:' + by + ':' + day }
  if state.waiting.by == by           -> 'kept'      waiting.touchedAt = at          (my earlier print still glows)
  otherwise                           -> 'joined'    waiting = null; holds += 1;
                                                     last = { pairId, at, live, days: { [opener]: waiting.day, [by]: day } }
  in every non-'already' case: seen[by] = day
  live = at - (waiting.touchedAt ?? waiting.at) <= 60_000
```

Consequences worth knowing:

- Two partners who press at about the same moment: one compare-and-set wins and opens; the other conflicts,
  re-reads, and joins. Both see a completed hold, `live: true`.
- An evening partner and a morning partner: A opens on Monday night, B joins on Tuesday morning, A opens again on
  Tuesday night, and so on. One hold a day, nobody waits on midnight.
- Partners in distant time zones pressing together while their labels differ: still one open and one join.
- A partner who is away: the other's print waits for as long as it takes. Holding again on later days gives
  `kept`: the ritual still feels good, nothing new is recorded, nothing is paid, nothing is lost.

**After the reducer** (by the phone that pressed):

| Outcome | Then |
|---|---|
| `opened` | `rewards.pairHalf({ key: 'pair.pawhold', pairId, moduleId: 'meta-rhythm' })`. Unless the partner is ashore, `ports.notifyPartner({ kind: 'rhythm.paw.print', tag: 'paw', actionable: true, ... })`. |
| `kept` | Nothing further. |
| `joined` | `pairHalf` with the opener's `pairId` (this pays the Pearl). Merge `days/{my D}.pawHold = { at, live }`. Increment `state/counts.pawHoldsLive` if live. `ports.resolveNotice('paw')`. If not live, `ports.notifyPartner({ kind: 'rhythm.paw.met', tag: 'paw-met', ... })`. If live, `ports.postFeed` (section 7.3). Emit `paw-complete` with the receipt. |
| `already` | Nothing. |

In every case also merge `days/{my D}.pawPressed = { [me]: true }`.

**Offline.** The hold is accepted on the phone: `pawPressed` is merged (queued), the press `{ day, at }` is kept in
a small device-local pending list, and the pad shows my print with the "saved on this phone" caption. The
reconcile loop resolves pending presses, oldest first, when the server is reachable, using the original `at`.

**Healing.** On each reconcile run my phone also: calls `pairHalf` for `waiting.pairId` if the waiting print is
mine, and for `last.pairId` if I am in `last.days` (both are duplicates if already sent; a device-local set of the
last 8 pair ids avoids the call); and writes `days/{last.days[joiner]}.pawHold` if it is missing.

**What the pad shows** (derived; `today` is my DayKey):

```
pressedToday  = state.seen[me] == today or a pending press exists for today
completeToday = state.last?.days[me] == today
theirsWaiting = state.waiting?.by == partner
mineWaiting   = state.waiting?.by == me or a pending press exists
metToday      = state.last != null and dayKeyAt(state.last.at, myZone) == today

state    = completeToday ? 'complete' : theirsWaiting ? 'theirs-waiting' : mineWaiting ? 'mine-waiting' : 'open'
canPress = not pressedToday
mine = pressedToday ; theirs = theirsWaiting or completeToday ; complete = completeToday
```

| Pad state | Picture | Caption (6.3) | Can hold? |
|---|---|---|---|
| `open` | Empty pad, soft pulse every 4 s. If `metToday`, a small pair of prints sits under the pad. | "Hold to leave your print." | yes |
| `theirs-waiting` | Partner's print glowing in their colour on the right half. | "{partner} left a print here. Hold to join it." | yes |
| `mine-waiting`, held today | My print glowing in my colour on the left half. | "Your print is glowing. It'll keep." | no |
| `mine-waiting`, from an earlier day | The same, slightly softer. | "Your print is still glowing. Hold again to keep it warm." | yes |
| `complete` | Both prints, touching; two tiny otters holding paws above the pad. | "Paws held." or the live line | no |

Prints are placed left for me and right for my partner on my phone (mirrored on theirs), so each person's own
print is under their own thumb. No dates or times are shown anywhere on the pad.

**Live.** While my pad is down, my phone sends `{ t: 'down' }` on the channel, then `{ t: 'up' }` on release or
commit. A `down` with no `up` expires after 3.5 s. `partnerHolding` drives a shimmer ring in the partner's colour
around my pad; `live` (both down) makes the two rings beat together. The **spin flourish** plays on a phone when it
observes a completed hold with `last.live == true` within 2 minutes of `last.at` and a `PawHoldPad` is mounted;
otherwise the quiet completion plays (or a toast, 4.11).

**What a Paw Hold does not do.** It does not stamp the day and it adds no Tide Goal points. It is its own small
thing with its own Pearl.

### 4.6 Weekly Tide Goal

1. Opens with the unlock `meta.tide-goal` (level 5 or day 7, overview 7.4). Before that `TideGoalCard` renders
   nothing and no tier is paid. The first paying week is the ISO week containing the day the unlock opened; points
   from earlier days in that same week count.
2. Points for one day label: `min(4, stamps + (both ? 1 : 0) + (game ? 1 : 0))` where `stamps` is 0, 1 or 2.
3. Points for a week: the sum over its seven labels (Monday to Sunday). Always **derived** from day documents;
   there is no counter to drift. A snapshot is written to the week document for readers outside the loaded window.
4. Tiers: 4, 9, 16. `reached` is the highest tier whose threshold is at or below the points. Reachability, for
   tests: four solo days = 4 (tier 1); two both-in days = 6 (tier 1); three both-in days = 9 (tier 2); four
   both-in days with a shared game each = 16 (tier 3); five both-in days without games = 15 (tier 2); six = 18
   (tier 3).
5. Tier step (reconcile loop, either phone, for each fully loaded week from the first paying week on): if the
   derived tier is above `weeks/{week}.reached`, compare-and-set the week document with `reached` raised and
   `tiers[t] = { at }` for every newly reached tier (a late sync can raise two at once). The winner then, for each
   new tier: `rewards.grant({ key: 'milestone.tide.t<t>', moduleId: 'meta-rhythm', sourceId: week + ':t' + t })`, merges
   `raftPaid[t] = true`, adds to the counts (7.4), posts the feed line and emits `tide-tier`. Healing: tiers without
   `raftPaid` are granted again by either phone.
6. That one grant pays everything for the tier (Shells, Pearls, Bond XP) into the shared purse, so there is nothing for
   the other partner to claim and nothing that can expire. A partner who was away finds the purse fuller.
7. The card shows the pooled points and the marks. It never shows a split, a per-day breakdown by person, a
   projection, or days remaining. On Monday it shows 0 and "A fresh tide." A week that ends below a mark simply
   ends: no summary of what was not reached.
8. Being ashore changes nothing here. Tiers stay 4 / 9 / 16.

### 4.7 Gentle rules that apply to everything above

- Every stored number only goes up. No field in this kit is ever decremented.
- No timer, countdown or "x left today" appears in any component. Dates are shown as dates through
  `dateLabel` from `@/core/copy`.
- No rhythm state blocks a screen or a feature. Every hook returns usable values while loading and when the
  partner is absent.

### 4.8 Ashore

1. `useAshore().set(n)` with `n` in 1..14 (clamped): `from = today`, `until = addDays(today, n - 1)` in my labels.
   Writes `meta-rhythm.away/{me} = { from, until, untilMs, setAt }` where `untilMs` is the instant of 04:00
   wall-clock on `until + 1` in my zone, and merges `ashore: { [me]: true }` into each day document from `from`
   to `until` (at most 14 small merges; documents are created if needed).
2. Renewable: calling `set(n)` while ashore replaces the period with today..today + n - 1. Days that fall out of a
   shortened period get `ashore: { [me]: false }`. There is no limit on renewals and no cool-down.
3. `set(null)` ("I'm back"): `until` becomes yesterday (the document stays, for history), and future days get
   `false`. Today stays marked: harmless, since a both-in day outranks it.
4. A member is ashore on day `D` when their away document has `from <= D <= until`. For the partner, `D` is the
   partner's own today.
5. The period ends by itself at `untilMs`. No prompt, no "welcome back" from this kit (recap owns that).
6. No reason is asked, stored or implied. The sheet offers three presets (3, 7, 14 days) and a stepper for any
   length from 1 to 14, and shows the return date as a date.
7. Being ashore never limits the member: they can open the app, stamp, hold paws and earn as usual. A both-in day
   while ashore is a both-in day.
8. The partner sees `AshoreBadge` and, once, a feed line (7.3). Nothing else changes for them.
9. Notices. While either partner is ashore, `sharedLoopsPaused()` is true and:
   - this kit sends no `rhythm.paw.print` notice to an ashore partner (the print still waits);
   - `shouldHoldAppNotice(kind)` returns true for class `app` notice kinds that begin with any prefix in
     `SHARED_LOOP_KINDS` (`'rhythm.'`, `'tidegoal.'`, `'season.'`, `'recap.week'`). The kit that would
     send one checks this first and skips it for both partners (not queued; the recap covers absences);
   - for the ashore member, the push sender treats every class `app` notice as inbox-only until `untilMs`. The
     Worker reads `untilMs` straight from the away document, so it needs no time-zone maths.
   Class `partner` and class `turn` notices are untouched; a member who wants silence uses quiet tide.

### 4.9 Pace and tucked in

**Pace.** Stored in my private document; default `regular`. `paceCounts`: Light = 3 today items and 2 suggested
goals; Regular = 4 and 3; Lots = 5 and 5. Home and the Cove read these as *suggested* counts. Pace changes no
reward, cap, tier or threshold, appears in no shared document, feed line or stat, and takes effect at once.

**Tucked in.** The explicit end of my day.

1. Three ways in: `set-done` (home calls `tuckIn('set-done')` when every item of my today set is done; the count
   is `paceCounts(pace).todayItems`), `ceiling` (`RhythmHost` watches `useWallet().resting` and calls
   `tuckIn('ceiling')` the first time it turns true on a DayKey), and `manual` (`TuckInButton`).
2. `tuckIn` merges `days/{D}.tucked = { [me]: true }` (shared, no reason), increments my private `health.tucked`
   (and `health.ceiling` for that reason) once per day, emits `tucked`, and for `set-done` and `manual` calls
   `ports.restRewards(D)`. Idempotent: a second call on the same day does nothing.
3. What "resting until morning" means in v1: the today set and this kit's own suggestions rest (home draws the
   chips as resting and stops proposing more); my class `app` notices rest until my next DayKey (the sending kit
   reads `useTuckedIn`); and repeatable Shell rewards rest where the economy says so (always after the ceiling; after
   the other two reasons only if `restRewards` has been given an implementation). The kit never assumes the port did anything, and
   its copy never claims Shells have stopped unless `useWallet().resting` is true.
4. What never rests: every feature, the Paw Hold, stamps, both-in days, Pearls, milestones. A tucked-in partner
   who plays a round with their partner at midnight still completes pairs.
5. There is no untuck. The state ends at my next rollover because the new day has a new document.
6. `partnerTuckedIn` reads the partner's flag on the partner's own today. `bothTuckedIn` is both flags. Whether
   home draws the partner asleep is home's decision (it should respect the partner's `presence` share level).

### 4.10 Gentle tally

1. Documents: `meta-rhythm.tally/{scope}.raft` (shared) or `meta-rhythm.tally/{scope}.{memberId}` (private to that
   member, for `who: 'me'`). Ids may hold only `A-Z a-z 0-9 . _ -`, at most 80 characters; a scope is at most 40, and
   a longer or badly formed one throws in development.
2. `bump(n)`: atomic increment of `total` by `n`, and set today's bit in my own month mask
   `m.{me}.{'YYYY-MM'}` (read the cached value, OR the bit, merge). Each member writes only their own masks, so
   there is nothing to conflict.
3. `daysTakenPart`: for `'me'`, the number of set bits in my masks; for `'raft'`, the number of set bits in the OR
   of both members' masks.
4. `last7` (my today and six days back): for `'raft'`: `both` if both members' bits are set, `one` if exactly one,
   else `ashore` if either was ashore that day, else `none`. For `'me'`: `one` if my bit is set, else `ashore` if
   I was ashore, else `none` (never `both`).
5. A tally has no run, no best run and no reset. A feature must not derive one from `last7`.
6. A tally bump is not a stamp. Features call `stampDay` separately.

### 4.11 Reconcile loop and ceremonies (`RhythmHost`)

Single-flight, debounced 300 ms. Triggers: mount, any change to a subscribed rhythm document, `online`,
`visibilitychange` to visible, rollover. Steps in order: Together Days counting (4.3), milestone healing, tide
tiers (4.6.5), pending paw presses and paw healing (4.5).

Working window (filtered from the loaded collection): day documents from `today - 34` to `today + 15` (the look-ahead covers ashore flags and a partner
whose label is ahead of mine), the three state documents, both away and zone documents, my private document, the week
documents for the weeks in the window, and tally documents on demand.

Ceremonies are local and play once per device. A device-local record (`seen`) remembers the last celebrated
both-in day, paw pair id, tier per week and milestone. On first run after install the record is filled silently.

| Event | Fresh if | Plays as |
|---|---|---|
| Both-in day | the day is my today or yesterday | If a `TideChart` is mounted: the shell lights (section 8) with `RewardChips` when this phone holds the receipt. Otherwise `ports.toast`. |
| Paw Hold complete | observed within 36 h of `last.at` | On a mounted pad: the join animation, plus the spin if live and within 2 minutes. Otherwise `ports.toast`. |
| Tide tier | the week is my current week or the one before | On a mounted card: the wave passes the buoy. Otherwise `ports.toast`. |
| Milestone | always, once per device | `RhythmHost` opens the milestone sheet at the next moment the member is on home and idle; never over a game. |

Anything not fresh is marked seen without ceremony: a member back after ten days does not get ten toasts.

---

## 5. Data model

All documents are small (well under 1 KB). Shared unless marked private.

### 5.1 `meta-rhythm.days/{dayKey}`

```ts
interface DayDoc {
  day: DayKey;
  stamps?: Partial<Record<MemberId, true>>;        // merge; one key per member
  game?: true;                                     // a shared game was finished on this label
  pawPressed?: Partial<Record<MemberId, true>>;    // this member used their hold on this label
  pawHold?: { at: number; live: boolean };         // a hold completed on this label (the joiner's label)
  tucked?: Partial<Record<MemberId, true>>;
  ashore?: Partial<Record<MemberId, boolean>>;     // false = was planned, then shortened
}
```

Writes: `merge` only. No compare-and-set. Each member writes only their own keys, except `game` and `pawHold`,
which are set-once values that both phones would write identically.

### 5.2 `meta-rhythm.state/raft`

```ts
interface RaftRhythmState {
  togetherDays: number;                            // == number of set bits in `both`
  both: Record<string /* 'YYYY-MM' */, number>;    // bit (dayOfMonth - 1); at most 31 bits
  firstBothDay?: DayKey;
  lastBothDay?: DayKey;
  milestones: Record<string /* '10' */, { day: DayKey; at: number; paid?: true }>;
}
```

Writes: **compare-and-set** for the counting step (`ifRev: 0` creates it). `milestones[n].paid` is a
plain merge.

### 5.3 `meta-rhythm.state/paw`

```ts
interface PawState {
  waiting: null | { by: MemberId; day: DayKey; at: number; touchedAt?: number; pairId: string };
  seen: Partial<Record<MemberId, DayKey>>;         // latest label whose press has been resolved
  holds: number;                                   // lifetime completed holds
  last: null | { pairId: string; at: number; live: boolean; days: Record<MemberId, DayKey> };
}
```

Writes: **compare-and-set** only, always the result of `resolvePress` (`ifRev: 0` creates it).

### 5.4 `meta-rhythm.weeks/{isoWeek}`

```ts
interface WeekDoc {
  week: string;                                    // '2026-W52'
  points: number;                                  // snapshot of the derived value
  reached: 0 | 1 | 2 | 3;
  tiers: Partial<Record<'1' | '2' | '3', { at: number }>>;
  raftPaid?: Partial<Record<'1' | '2' | '3', true>>;   // the tier's one grant has been confirmed
}
```

Writes: **compare-and-set** to raise `reached` and add `tiers`. `points` and `raftPaid` are merges.

### 5.5 `meta-rhythm.away/{memberId}`

```ts
interface AwayDoc { from: DayKey; until: DayKey; untilMs: number; setAt: number }
```

Written only by its member (`merge` / set). Read by the partner and by the Worker's push
sender.

### 5.6 `meta-rhythm.pace/{memberId}` — **private to its author**

```ts
interface MyRhythm {
  pace: Pace;                                      // default 'regular'
  lastStampDay?: DayKey;
  kinds?: Partial<Record<StampKind, number>>;      // first-stamp-of-day counts, for the diagnostics screen
  health?: { days: number; tucked: number; ceiling: number };   // the local health signals (overview section 12)
}
```

### 5.7 `meta-rhythm.tally/{scope}.{raft | memberId}`

```ts
interface TallyDoc {
  total: number;                                               // atomic increment
  m: Partial<Record<MemberId, Record<string /* 'YYYY-MM' */, number>>>;   // day bit masks, own key only
}
```

The `.memberId` form is **private to its author**.

### 5.8 Channel and device-local state

Ephemeral channel `meta-rhythm.paw`: `{ t: 'down' }`, `{ t: 'up' }`. Nothing else, nothing persisted.

Device-local (`@/core/prefs`, never synced): `meta-rhythm.seen` (ceremonies played), `meta-rhythm.pawPending`
(offline presses), `meta-rhythm.pawSent` (last 8 pair ids), `meta-rhythm.pawOneTap` (accessibility setting),
`meta-rhythm.tideIntroSeen`.

### 5.9 `meta-rhythm.zones/{memberId}` and `meta-rhythm.state/counts`

```ts
interface ZoneDoc { tz: string; at: number }       // written only by its member, only when tz changed
interface RhythmCounts { pawHoldsLive?: number; tideMarks?: number; highTides?: number }   // atomic increments (7.4)
```

### 5.10 `config.ts`

```ts
export const RHYTHM = {
  rolloverHour: 4,
  chartDays: 7,
  windowBack: 34, windowAhead: 15,
  paw: { holdMs: 2000, slopPx: 24, drainMs: 300, liveWindowMs: 60_000, spinFreshMs: 120_000, downTimeoutMs: 3500 },
  tide: { tiers: [4, 9, 16] as const, maxPerDay: 4, unlockId: 'meta.tide-goal' },
  ashore: { maxDays: 14, presets: [3, 7, 14] as const },
  pace: {
    light:   { todayItems: 3, suggestedGoals: 2 },
    regular: { todayItems: 4, suggestedGoals: 3 },
    lots:    { todayItems: 5, suggestedGoals: 5 },
  },
  milestones: { fixed: [10, 25, 50, 100, 200, 365] as const, every: 365 },
  ceremonyFreshMs: 36 * 3_600_000,
  casTries: 4,
  sharedLoopKinds: ['rhythm.', 'tidegoal.', 'season.', 'recap.week'] as const,
} as const;
```

---

## 6. Content needed

All strings live in `src/kits/meta-rhythm/strings.ts` as a flat record and pass `lintCopy`. Lines with several
variants are chosen with `pick(variants, seed)` (seed = DayKey or week), never at random. Tone: warm, plain, a
little dry. Describe what is there. Never mention what is missing, never name a partner as the reason for
anything, never count down. `lintCopy` is strict about the glossary: "Shells" with a capital is the currency, so the
chart's marks are called **days** in copy, never shells; "the Raft", "the Cove" and "the Logbook" take their capital;
use the single character "…"; and every string with `{partner}` needs a `.solo` sibling that reads well before pairing.
About 110 strings in total; the examples below set the voice and the builder writes
the rest.

### 6.1 Tide Chart (about 14 strings)

- Legend: "Both of you were in" · "One visit" · "A quiet day" · "Ashore" · "Today"
- Sheet title: "The Tide Chart"
- Sheet body: "The last seven days, nothing more. Days roll off the end on their own. There is nothing here to keep
  up and nothing to lose."
- Sheet footnote: "Days turn over at 4 in the morning, so late nights count for the day they feel like."
- Long-distance footnote (shown when the partners' zones differ): "Each of you has your own day. A day lights
  up when you have both been in on the same date, wherever you are."

### 6.2 Together Days (about 22 strings)

- Caption: "Together Days" · Sub-caption: "Days you were both in. This number only grows."
- Zero, paired: "Your first Together Day is whenever you're both in."
- Solo float: "Together Days begin when your partner comes aboard."
- "Next keepsake at {n}."
- Both-in lines (8 variants needed), for example:
  1. "Both in today. A Pearl for the Raft."
  2. "That's a Together Day. Number {n}."
  3. "Two otters, one day. Pearl earned."
  4. "Both aboard today. The day is lit."
  5. "Together Day {n}, in the Logbook."
  6. "You both dropped by today. The Raft noticed."
- Milestone sheet, one title and one line each (7 needed, plus the yearly pattern):
  - 10: "Ten Together Days" / "Ten days with both of you in them. The Raft is starting to feel lived in."
  - 25: "Twenty-five Together Days" / "Enough days that you both know where everything is kept."
  - 50: "Fifty Together Days" / "Fifty days that had the two of you in them. The otters kept count so you didn't have to."
  - 100: "One hundred Together Days" / "A hundred lit days. The otters have opinions about the furniture now."
  - 200: "Two hundred Together Days" / "Not a run, not a record. Just a lot of days you both turned up for."
  - 365: "A year of Together Days" / "Three hundred and sixty-five of them, however long that took."
  - yearly: "{years} years of Together Days" / "{n} days with both of you in. Take your time over the next one."
- Sheet button: "Lovely" (closes). No share prompt, no upsell.

### 6.3 Paw Hold (about 24 strings)

- "Hold to leave your print."
- "Keep holding…" (while the ring fills)
- "Almost. Hold a moment longer." (first early release of the day only)
- "Your print is glowing. It'll keep."
- "Your print is still glowing. Hold again to keep it warm."
- "{partner} left a print here. Hold to join it."
- "Paws held."
- "Paws held, at the very same moment." (live)
- "Your print found its pair today." (the opener, on the day it was joined)
- "Saved on this phone. It'll float over when you're back in signal."
- "Your print will be here when your partner comes aboard." (solo float)
- Notice to partner: title "{name} left a paw print" / body "Hold yours whenever you like. It'll keep."
- Notice to opener: title "Paws held" / body "{name} joined your print."
- Accessible name of the pad: "Paw Hold. Press and hold for two seconds." One-tap variant: "Paw Hold. Tap once."

### 6.4 Tide Goal (about 16 strings)

- Card title: "This week's tide" · "{points} on the Raft this week" · "Next mark at {n}."
- Monday: "A fresh tide."
- Tier lines: "First tide mark reached." · "Second tide mark. The water's well up." · "High tide. All three marks
  this week."
- Explainer (info tap): "Anything either of you does adds to the tide. Days you're both in add a little more.
  Weeks simply end; nothing carries over and nothing is owed."
- First appearance (once): "New on the Raft: a weekly tide. One number for the two of you, three marks to pass."

### 6.5 Ashore (about 18 strings)

- Sheet title: "Going ashore"
- Body: "Take a break from the Raft's shared loops. Everything will be right here. No need to say why."
- Presets: "A few days" · "A week" · "Two weeks" · stepper label "{n} days"
- "Back aboard on {date}." · Button: "Go ashore" · Secondary: "Not now"
- While ashore: "You're ashore until {date}." · "Stay longer" · "I'm back"
- Badge: "ashore until {date}"
- Badge popover (partner's view): "{partner} is ashore until {date}. Everything still works, and anything you
  leave will keep."
- Feed: "{name} went ashore until {date}." · "{name} is back aboard."

### 6.6 Tucked in and pace (about 20 strings)

- Button: "That's me for today" · After: "Tucked in"
- Tuck-in lines (10 variants needed), for example:
  1. "All tucked in. Today's set is resting until morning."
  2. "That's the day. The otters are floating."
  3. "Tucked in. Everything still works; nothing is waiting on you."
  4. "Day's done. The Cove will be here in the morning."
  5. "All tucked in. Anything from here is just for fun."
  6. "Lights low on the Raft. Sleep well, or don't. We're easy."
  7. "The set is done and so are you, officially."
- Both: "Both tucked in. Paws held, lights low."
- Ceiling only (shown when `useWallet().resting`): "Shells are resting until morning."
- Pace title: "Your pace" · Body: "How much the Raft suggests each day. Only you can see this, and it never
  changes what anything is worth."
- Options: "Light" / "A few small things" · "Regular" / "A comfortable handful" · "Lots" / "Plenty to pick from"

### 6.7 Art (drawn in SVG, in code)

Four shell marks (pearl-lit, half-lit, sand, ashore tag) at 20 and 36 px on one path; a paw print (one large pad,
four toe beans) in two colours; the pad ring; a wave line with three buoys; a suitcase glyph; a pair of 24 px
otters holding paws (requested from the pet domain's otter avatar; fall back to two paw prints touching if the
avatar component is not ready).

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

### 7.1 Rewards (keys only; amounts live in the economy config)

| Moment | Call | Made by | Expected amount (overview 7) |
|---|---|---|---|
| My stamp | `pairHalf('pair.day', 'day:' + D)` | each partner's phone | 1 Pearl + 20 Bond XP when the second half lands |
| My hold opens or joins | `pairHalf('pair.pawhold', pairId)` | each partner's phone | 1 Pearl when the second half lands |
| Together Days milestone | `grant('milestone.days.<n>' \| 'milestone.days.year', sourceId '<n>')` | counting winner, healed by either | Pearls: 3 / 4 / 6 / 8 / 10 / 15, then 15 a year |
| Tide tier | `grant('milestone.tide.t<t>', sourceId '<week>:t<t>')` | tier winner, healed by either | 40 / 60 / 100 Shells for each member, Pearls 2 / 2 / 3, Bond XP 30 / 30 / 40, all into the shared purse |

Stamps themselves pay no Shells: the feature that called `stampDay` already granted its own reward. There is no
reward for opening the app, for a tally, for pace, for going ashore or for tucking in.

### 7.2 Notifications (through `ports.notifyPartner`; class `partner`)

| Kind | When | Title / body | Flags |
|---|---|---|---|
| `rhythm.paw.print` | My hold `opened`, and the partner is not ashore | "{name} left a paw print" / "Hold yours whenever you like. It'll keep." | `tag: 'paw'`, `actionable: true`, link to home's pad. Resolved on join. |
| `rhythm.paw.met` | My hold `joined`, not live | "Paws held" / "{name} joined your print." | `tag: 'paw-met'`, not actionable |

At most one of each per sender per day by construction. This kit sends nothing else: no "the shell is half lit",
no "one more for the tide mark", no reminder of any kind. There is deliberately no code path for them.

### 7.3 Feed moments (through `ports.postFeed`, `actors: 'raft'` unless noted)

The Wake's store wants a predicate and adds the subject itself, so each line also has a predicate form for the
default port: "reached {n} Together Days", "held paws at the very same moment", "passed the first tide mark this week"
or "reached high tide", "went ashore until {date}", "came back aboard".

| Kind | Line | Weight | dedupeKey |
|---|---|---|---|
| `rhythm.milestone` | "We reached {n} Together Days." | 3 | `rhythm.milestone:{n}` |
| `rhythm.paw.live` | "We held paws at the very same moment." | 1 | `rhythm.paw.live:{day}` |
| `rhythm.tide` | "The Raft passed the {first / second} tide mark this week." or "High tide: all three marks this week." | 2 | `rhythm.tide:{week}:{t}` |
| `rhythm.ashore` (actor: the member) | "{name} went ashore until {date}." | 1 | `rhythm.ashore:{memberId}:{from}` |
| `rhythm.aboard` (actor: the member) | "{name} is back aboard." Only when "I'm back" is tapped, never on automatic expiry. | 1 | `rhythm.aboard:{memberId}:{day}` |

Ordinary both-in days and ordinary Paw Holds are not feed moments; the chart and the pad already say it.

### 7.4 Counters (all Raft-scope, all cumulative)

The platform's `stats` service records plays only, so the kit keeps its own numbers: Together Days in `state/raft`,
completed holds in `state/paw.holds`, and `pawHoldsLive`, `tideMarks` (every tier), `highTides` (tier 3 weeks) in
`state/counts`. Keepsakes reads `useTogetherDays()` and listens to `onRhythm('paw-complete' | 'tide-tier' | 'milestone')`.
There is no per-member rhythm counter, by design.

### 7.5 Requests to other kits

| To | Request |
|---|---|
| `meta-economy` | The keys in 7.1 exist in its config. A repeated `pairHalf` or milestone grant is a duplicate. Unlock id `meta.tide-goal`. `useWallet().resting` true exactly when my repeatable Shell ceiling for my DayKey is reached. |
| `meta-notify`, `meta-push` | The **caller** of a class `app` notice skips it if `shouldHoldAppNotice(kind)` (notify does not import this kit); hold my class `app` notices while I am tucked in; treat class `app` as inbox-only for a recipient whose `meta-rhythm.away` document has `untilMs` in the future. |
| `meta-home` | Call `tuckIn('set-done')` when the today set completes; size the set with `paceCounts`. Mount `TideChart`, `PawHoldPad`, `TideGoalCard`, `TuckInButton`, `AshoreSheet`. |
| `meta-seasons`, `meta-recap`, `meta-keepsakes` | Read days through `useDayRecords` / `fetchDayRecords` and `onRhythm`, never the raw documents. Recap may save a keepsake card on the `milestone` event. |
| pet | Draw the Cove's paw glow from `usePawHold().state` and `metToday`; provide the two-otter "holding paws" pose. |

---

## 8. Juice and delight

- **A shell lights.** When a day becomes both-in while the chart is on screen: the shell tilts 8 degrees, a pearl
  rolls in from the right, the glow blooms over 500 ms, six small sparkles drift up, and Together Days counts up
  by one with a soft overshoot. Sound: a glassy two-note "tink" (sine, 880 Hz then 1320 Hz, 90 ms each).
- **Half-lit.** The first stamp of the day raises the glow halfway with a 250 ms ease. One quiet note.
- **The hold.** The ring fills clockwise from the top; under it a low hum rises from 220 Hz to 440 Hz over the two
  seconds; the pad sinks 2 px as if pressed into wet sand. On commit: the print stamps in with a 1.08 scale pop, a
  20 ms haptic tick, a soft thump. On early release the ring drains and the hum falls away; nothing else.
- **Prints meet.** The two prints slide together until the pads touch, a ripple spreads from the join, and two
  tiny otters pop up above the pad holding paws. Chime: a perfect fifth. Haptic 15-60-30.
- **The spin.** For a live hold the otters drift one full slow turn (1.6 s), trailing a ring of bubbles, with a
  five-note rising arpeggio. Reduced motion: no turn; the bubbles fade in place.
- **Partner is holding too.** A second ring in the partner's colour traces the pad in time with theirs.
- **Tide mark.** The wave line swells past the buoy, the buoy bobs twice and its lamp turns on. Sound: filtered
  noise swell, 600 ms. At the third mark all three lamps blink once in sequence.
- **Milestone sheet.** A full-height sheet: the big number written in pearls, both otters on the Raft at dusk, one
  line of copy, one button. Confetti is replaced by slow rising lanterns of light.
- **Tucked in.** Home dims by 8 percent, my otter rolls onto its back; when both are tucked in the otters link
  paws and three small "z" bubbles drift. A single low, warm note.
- **Ashore.** The otter's badge is a tiny suitcase with a luggage tag in the member's colour. No sad pose.

All sound is synthesized through `@/core/fx` and follows the device sound setting. Every haptic has a visual and
an audible twin (haptics do nothing on iOS).

---

## 9. Accessibility and settings

- **Paw Hold without holding.** A device setting "Tap instead of hold" (`meta-rhythm.pawOneTap`, also offered the
  second time a hold is released early): one tap starts a two-second fill that completes by itself; a second tap
  within the two seconds cancels. Keyboard and switch activation always use this path. Screen readers announce
  "Holding" at the start and the resulting caption at the end.
- **Targets.** Pad at least 96 px; every other control at least 44 px; shells in the full chart are 36 px with 8 px
  gaps and the whole row is one tappable region.
- **Not colour alone.** Each mark has a distinct shape cue (pearl, half fill line, plain, tag) as well as its
  glow. Contrast of the fill line against the shell is at least 3:1.
- **Screen readers.** The chart is a list of seven items with the labels in 4.4.8, followed by "Together Days:
  {n}". The Tide Goal card reads "This week's tide: {points}. Next mark at {n}." Live regions are polite.
- **Reduced motion** (system setting or the app pref): no tilt, roll, spin or bob; crossfades of 150 ms; counts
  change without overshoot.
- **Text scaling.** Components hold together at 200 percent text size; captions wrap to two lines, numbers never
  truncate.
- **Settings surfaced through the Locker** (the settings kit mounts these): Your pace (`PacePicker`); Go ashore /
  I'm back (`AshoreSheet`); Tap instead of hold; a plain paragraph "What your partner can see: whether a day had
  one visit or two, your paw print, that you are ashore and until when, that you are tucked in. Not what you did,
  not when, not your pace."
- No setting in this kit can switch on a streak, a reminder or a comparison.

---

## 10. Acceptance checklist

1. `dayKeyAt` returns every value in the two reference tables of 4.1, including both daylight-saving days.
2. `isoWeekOf` returns every value in the ISO table, and `daysOfIsoWeek('2026-W53')` is 2026-12-28 to 2027-01-03.
3. Calling `stampDay` ten times in one day writes one stamp, sends one `pair.day` half and emits one `stamp`
   event with `first: true`.
4. Two-phone, same zone: A does a check-in at 09:00; both phones show today's shell half-lit, with no indication
   of who it was. B answers the daily question at 21:00; within two seconds both phones show the shell pearl-lit,
   Together Days goes up by exactly one on both, the purse gains exactly one Pearl, and B sees reward chips.
5. Two-phone, race: both phones go offline, each stamps the same label, both come back at the same moment.
   Together Days rises by exactly one and one Pearl is paid.
6. Long distance: A in Asia/Tokyo stamps at 2026-01-14T20:00Z and B in America/New_York stamps at
   2026-01-16T03:00Z; both are label 2026-01-15 and the day is both-in. A stamping at 2026-01-15T20:00Z and B at
   the same instant produce labels 01-16 and 01-15 and no both-in day from those two stamps alone.
7. At 03:30 local a stamp lands on yesterday's label; at 04:00 `useLocalDay` re-renders with the new label and a
   new open shell appears without reloading.
8. The tenth both-in day opens the milestone sheet once on each phone, pays the milestone grant once, and posts
   one feed line. Killing the app between the count and the grant still results in exactly one grant after the
   next launch.
9. Paw Hold, async: A holds for two seconds on Monday evening; A's pad shows "Your print is glowing". B opens the
   app on Tuesday morning, sees A's print with "left a print here", holds, and both prints meet; one Pearl is
   paid; A's inbox item resolves. A can open a new print on Tuesday evening.
10. Paw Hold, live: with both phones on the pad, each shows the other's ring while both are down; both commit
    within a minute; both phones play the spin; exactly one hold is counted and one Pearl paid.
11. Releasing the pad at 1.5 s records nothing. With "Tap instead of hold" on, one tap completes a hold.
12. A hold made in airplane mode shows the "saved on this phone" caption and resolves, with the right outcome,
    within a few seconds of reconnecting.
13. Tide Goal: four solo-stamp days by one partner in one ISO week reach tier 1 and pay that tier once into the shared
    purse (80 Shells for two members, 2 Pearls), also when both phones notice it at the same moment. Four both-in days with a
    shared game each reach tier 3. The card never shows who contributed what.
14. A stamp at Monday 03:50 local is labelled Sunday and adds to the ending week (and changes nothing if that
    member already stamped on Sunday); a stamp at Monday 04:05 starts the new week at 1 point.
15. Ashore: A picks "A week"; B's phone shows the suitcase badge with the right return date; the next seven days
    are drawn as ashore shells unless both stamp; B receives no paw-print notice during that time;
    `sharedLoopsPaused()` is true on both phones; "I'm back" clears it at once and posts one feed line.
16. Pace is readable only on its owner's phone (the partner's client cannot load the document), and changing it
    changes `paceCounts` at once and no reward amount.
17. `tuckIn('manual')` sets the shared flag once, a second call is a no-op, both flags produce `bothTuckedIn`, and
    the state is gone after the next rollover. After tuck-in every feature and the Paw Hold still work.
18. `useTally('x.y', 'raft')`: three bumps by A on one day and one by B the next give `total` 4, `daysTakenPart`
    2; a `'me'` tally by A is invisible to B.
19. No component, hook result, feed line, notice or stat in this kit identifies which partner was absent or did
    less; no stored number can decrease; no string contains a countdown. `copy.lint.test.ts` passes for
    `strings.ts`, with the two notices linted as nudges.
20. With the partner removed (solo float) every hook returns usable values, the chart draws, a print waits, and no
    screen blocks.

---

## 11. Build notes

### 11.1 Size and files

L, roughly 2,400 lines including tests. Suggested layout under `src/kits/meta-rhythm/`:

| File | Contents | Lines (approx.) |
|---|---|---|
| `index.ts` | Public exports (the `@/core/days` face) | 40 |
| `config.ts`, `strings.ts` | Numbers; all copy | 60 + 160 |
| `platform.ts`, `shell.ts` | The adapter over the platform (3.1); the overlay registration (3.9) | 100 |
| `daykey.ts`, `isoweek.ts`, `bits.ts` | Pure date and bit helpers | 180 |
| `marks.ts` | Pure: `markFor`, `dayRecord`, `dayPoints`, `weekPoints`, `tierFor`, `isMilestone`, `nextMilestone` | 140 |
| `paw.ts` | Pure: `resolvePress`, `padView` | 120 |
| `store.ts` | Subscriptions, caches, window management | 200 |
| `stamp.ts`, `reconcile.ts`, `cas.ts` | Stamp flow; the reconcile steps; `casUpdate(col, id, fn, tries)` | 320 |
| `ashore.ts`, `tuck.ts`, `pace.ts`, `tally.ts` | The four small services | 260 |
| `events.ts`, `ports.ts`, `seen.ts` | Emitter, ports, ceremony memory | 120 |
| `hooks.ts` | All hooks | 220 |
| `components/*` | `ShellMark`, `TideChart`, `TideChartSheet`, `TogetherDays`, `PawHoldPad`, `TideGoalCard`, `AshoreBadge`, `AshoreSheet`, `PacePicker`, `TuckInButton`, `MilestoneSheet`, `RhythmHost` | 650 |
| `fake.ts`, `dev/demo.html` | In-memory fake for other kits; every component on one page | 160 |
| `__tests__/*` | See 11.2 | 450 |

### 11.2 Pure units that need unit tests

- `dayKeyAt`: the reference table; hour 0, 3 and 4 boundaries; invalid zone fallback; zones at +14:00 and -12:00.
- `isoWeekOf`, `daysOfIsoWeek`, `addDays`, `diffDays`: the ISO table; month and year ends; leap day 2028-02-29.
- Time-zone pairs: the Tokyo and New York cases from acceptance item 6; a pair 15 minutes apart (Kolkata and
  Kathmandu) across the 04:00 line.
- `markFor`: all four marks; precedence of `both` over `ashore` and `ashore` over `one`; `ashore: false`; solo
  float with one member.
- Idempotent both-in: the counting function applied twice to the same day yields the same state; applied to 40
  days in shuffled order yields `togetherDays == 40`; milestone recorded exactly at 10.
- `isMilestone` / `nextMilestone`: 9, 10, 11, 200, 364, 365, 730, 731.
- `dayPoints` / `weekPoints` / `tierFor`: every reachability case in 4.6.4; cap of 4 a day; week boundaries with
  the 04:00 rollover (acceptance item 14).
- `resolvePress`: open, kept, joined, already; live inside and outside 60 s; live measured from `touchedAt`; two
  presses with the same label; presses replayed out of order from the pending list.
- `padView`: every row of the table in 4.5, plus "complete and a new partner print is waiting".
- Tally masks: set bit, popcount, OR across members, `last7` across a month boundary, day 31.
- `shouldHoldAppNotice` for each prefix and a non-matching kind.

Integration tests against the fake platform: acceptance items 3, 5, 8, 12 and 13.

### 11.3 Risks

- **Compare-and-set while offline** rejects with `OfflineError`; the three steps swallow it and wait for the next run.
- **Zone freshness.** A stale stored zone for the partner only affects how I draw their ashore and tucked-in
  state; their own stamps are labelled on their own phone.
- **Economy contract.** Keys and `sourceId`s must match the economy's config table 4.4 exactly.
- **Tuck-in and the economy.** Resting repeatable Shells after `set-done` could make members avoid finishing
  their set before playing. That is why the kit only asks through an optional port and why its copy never
  promises it. v1 leaves `restRewards` a no-op.
- **Two devices for one member.** Everything is idempotent per label; the only soft spot is a tally bit set on two
  offline devices in the same month (last write wins on that one number). Acceptable.

### 11.4 v1 and later

**v1 (this spec):** day keys and day maths; stamps; both-in days; Together Days with milestone grants; Tide Chart;
Paw Hold with async wait, offline queue and live flourish; Tide Goal with three tiers; ashore; pace; tucked in;
gentle tally; events and ports; the nine components; the fake; unit tests.

**Later (data model leaves room; nothing ships):**

- An optional "current run" display with automatic grace days (kelp anchors), computed from the `both` masks.
- Standing rest days per partner.
- "Lantern for you": one partner making a day count for both on the run and season path, never for Pearls.
- A month view of the chart in the Logbook, from the `both` masks.
- A chart caption that shows the shared window when the partners' days overlap in different zones.
- Pace-aware suggestions beyond counts.

### 11.5 Additions to the overview's 6.3 sketch (for the overview owner)

All additive: `stampDay` gains an optional third argument; `useTideChart`, `usePawHold`, `useTideGoal`,
`useAshore` and `useTuckedIn` return extra fields; `tuckIn` takes an optional reason. New exports: `dayKeyAt`,
`daysOfIsoWeek`, `addDays`, `diffDays`, `weekdayOf`, `useDayRecords`, `fetchDayRecords`, `useTogetherDays`,
`myDaysSinceLastStamp`, `isAshore`, `sharedLoopsPaused`, `shouldHoldAppNotice`, `paceCounts`, `bumpTally`,
`onRhythm`, `configureRhythm`, and the components `AshoreSheet`, `PacePicker`, `TuckInButton`, `RhythmHost`.
New Raft document `meta-rhythm.state/paw` (the waiting print); the per-day Paw Hold record stays in
`meta-rhythm.days/{dayKey}` as the overview states.

---

## 12. Changes (after review against PLATFORM.md section 16 and the economy config)

For an engineer who has already started. The public API is unchanged except the tally scope limit.

1. **Reward keys**: `milestone.together-days.<n>` / `.year` → `milestone.days.<n>` / `milestone.days.year` with
   `sourceId` = the count (`marks.ts` `milestoneKey`); `milestone.tide-goal.t<t>.raft` and `milestone.tide-goal.t<t>` →
   one key `milestone.tide.t<t>`.
2. **No per-partner Shell claims** (one shared purse): `WeekDoc.shells` and `MyRhythm.claimedThroughWeek` are gone.
3. **Tally ids** use `.` instead of `:` (the server refuses `:`); scopes are at most 40 characters.
4. **Zones** come from `meta-rhythm.zones`; the platform's `Member` has none.
5. **Ports have defaults**, and `shell.ts` mounts `RhythmHost`. Nobody has to call `configureRhythm`.
6. **Counters** live in `state/counts`; there is no `stats.bump`.
7. **Copy**: chart marks are "days", not lower-case "shells"; capitals for the Cove and the Logbook.
