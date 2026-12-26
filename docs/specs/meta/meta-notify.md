# meta-notify — Bottle Post and the Wake

Inbox, activity feed and delivery routing. Kind: **kit** · size **L** · priority **1** · depends on `meta-voice`.
Lives in `src/kits/meta-notify/`, re-exported by the platform as `@/core/notify` and `@/core/feed`.

Read with `docs/BRIEF.md`, `docs/PLATFORM.md` sections 11 and 16, `docs/api/services.md` (`notify`, `activity`) and
`docs/specs/meta/_overview.md` (sections 5, 6.4, 6.5, 7.7, 8.2, 8.3, 13). This spec only **adds** to the signatures
in overview 6.4; every addition is marked "(added)".

**Store of record (PLATFORM.md section 16).** Bottles live in `core.inbox` and Wake lines in
`core.activity.<YYYY-MM>`, written only through the section 11 services. This kit adds *extras* beside them
(`meta-notify.notices`, `meta-notify.moments`) and private per-member state. A feature that calls the services
directly therefore shows up in Bottle Post and the Wake too, and what this kit sends shows up on the services' badges.
Section 12 lists what changed from the first draft.

---

## 1. Summary and fantasy

Anything one partner does for the other arrives as a **bottle**: it bobs up as an otter toast if they are in the
app, and otherwise rests in **Bottle Post** until they come by. Things that need a tap (a turn, a reveal, a gift)
also sit in the **Waiting for you** tray until the feature says they are done. Everything the two of them do
leaves one calm line in **the Wake**, the trail behind the Raft, which either partner can answer with one of five
small reactions.

It matters for two because it is the only place the app speaks on a partner's behalf, so it is built to carry
gifts and never debts: there is no way to write "your partner is waiting", no read receipts, no last-seen, and a
private mute that the other person is never told about.

---

## 2. Modes and two-player model

**Model: shared state plus presence.** There are no turns and no live session in this kit.

| Thing | Mechanism | Who writes | Who reads |
|---|---|---|---|
| Notice (a bottle) | an inbox item in `core.inbox` (service `notify`) plus an extras document in `meta-notify.notices` | the sender's phone | the recipient's phone (and the sender's, for the delivery stamp) |
| Self news (app class, to myself) | the same two documents, sent with `notify.me`. **Not private**: the service has no private items, so never put anything in self news that the partner may not know | my phone | only my screens show it |
| Read, consumed and hidden marks | **private** document `meta-notify.state/{me}` | my phone | only my devices |
| Prefs and quiet tide | **private** document `meta-notify.prefs/{me}` (or `{me}.{random}`, 5) | my phone | only my devices (and the Raft Durable Object for `meta-push`) |
| Delivery marks | synced document `meta-notify.acks/{me}` | the recipient's phone | the sender's phone |
| Feed moment | an item in `core.activity.<YYYY-MM>` (service `activity`) plus an extras document in `meta-notify.moments` | either phone | both phones |
| Reaction | one key per member inside the extras document, written with merge | each phone writes only its own key | both |

No compare-and-set is needed: every concurrent write in this kit is either a deterministic-id `set` by one author,
a merge on a key only one member writes, an idempotent merge, or an atomic `inc`. No ephemeral channel traffic is used in v1; doc
sync is already live. Presence is read in one place only (section 4.6).

### 2.1 What each partner sees

Sam sends Alex a bottle (`notify.send({ to: 'partner', ... })`).

| Alex's situation | Alex sees | Sam sees |
|---|---|---|
| In the app, elsewhere | An otter toast within about a second. Bell dot. Item in Bottle Post; in the tray if actionable. | Stamp goes `sending` → `on-raft` → `on-their-device`. Nothing else. |
| In the app, already on the screen the bottle links to | No toast. The bottle is marked read and consumed silently. | Same stamps. |
| In the app, quiet tide on | No toast, no sound. Bell dot and tray still update. | Same stamps. Sam is never told about the quiet tide. |
| App in background or closed, no push | Nothing until Alex opens the app. Then: tray, bell dot, and at most one arrival toast (4.7). Never a toast storm. | Stamp rests at `on-raft`. No warning, no "not delivered", no timer. |
| App closed, push enabled (`meta-push`, later wave) | A system notification subject to budget and quiet hours. Tapping it opens the app, which routes to the bottle (4.7). | Same as above. |
| Alex's phone is offline for days | Everything waits. On return the items are simply there. | `on-raft`, indefinitely and calmly. |
| Sam's phone is offline when sending | Nothing yet. | The bottle shows `sending` with the label "At sea". It leaves when Sam is back in range. |

Solo float (no partner yet): `send` to `'partner'` is a no-op that resolves to `''`; self news, the bottle card, the
feed and local toasts all work.

### 2.2 Never blocked

Nothing in this kit waits on the partner. A waiting item can always be set adrift by its owner. The feed and the
inbox render from the offline cache.

---

## 3. Public API

### 3.1 Types

```ts
// ---- notices -------------------------------------------------------------
export type NoticeClass = 'partner' | 'turn' | 'app';   // A, B, C. There is no class D.

export interface NoticeInput {
  to: MemberId | 'partner' | 'both';   // 'both' (added): one notice each, same tag
  cls: NoticeClass;
  kind: string;                 // dotted, lower case: 'match.turn', 'note.new', 'gift.arrived' ...
  moduleId: string;
  title: string;                // app-written copy, 1..60 chars, passes lintCopy({ nudge: true })
  titleMany?: string;           // (added) used when count > 1; must contain '{n}'
  body?: string;                // 0..120 chars
  bodyIsUserText?: boolean;     // (added) body is the partner's own words: skip lint, never shown when sealed
  quoted?: readonly string[];   // (added) words the couple chose that the copy quotes: left out of the lint. At most 4
  link: DeepLink;               // starts with '/'
  tag?: string;                 // repeats with the same tag and recipient collapse into one item
  actionable?: boolean;         // sits in Waiting for you until resolved. Ignored for cls 'app'.
  sealed?: boolean;             // toast, tray and push show only "a bottle washed up". Default: see 4.4
  icon?: IconSpec;              // (added) default: partner otter / paddle / bottle by class
}

export interface Notice extends Omit<NoticeInput, 'to'> {
  id: string;
  to: MemberId;
  from: MemberId;               // (added) author; equals `to` for self news
  count: number;                // (added) sends collapsed into this item since it was last resolved, >= 1
  at: number;                   // server ms of the latest send
  firstAt: number;              // (added) server ms of the first send in the current run
  readAt?: number;              // the service's own `readAt`, or my private mark (4.3)
  resolvedAt?: number;
  displayTitle: string;         // (added) title or filled titleMany
}

export interface ToastInput { title: string; body?: string; link?: DeepLink; icon?: IconSpec }

// ---- prefs (private to each member) ---------------------------------------
export interface NotifyPrefs {
  classes: { partner: boolean; turn: boolean; app: boolean };  // defaults true, true, false
  digestTime: string | null;    // 'HH:MM' local; null = not chosen, so class C is never pushed
  quietHours: { on: boolean; start: string; end: string };     // default on, '21:30' to '08:00'
  quietUntil: number | null;    // quiet tide end, server ms
  discreet: boolean;            // every toast and push for me is shown as sealed. Default false
  muted?: Record<string, readonly NoticeClass[]>;  // (added) by the start of the module id: { 'rpg-': ['turn'] }
}

// ---- delivery ---------------------------------------------------------------
export type DeliveryState = 'sending' | 'on-raft' | 'on-their-device';

// ---- feed ---------------------------------------------------------------------
export type ReactionId = 'heart' | 'laugh' | 'wow' | 'proud' | 'hug';

export interface FeedPost {
  kind: string; moduleId: string;
  line: string;                 // one sentence, past tense, 1..90 chars; may contain '{actors}'
  lineMany?: string;            // (added) used when merged count > 1; must contain '{n}'
  quoted?: readonly string[];   // (added) as in NoticeInput. Not stored
  actors: MemberId[] | 'raft';
  icon?: IconSpec; link?: DeepLink;
  weight?: 1 | 2 | 3;           // default 1; 3 = milestone, pinned for the day
  dedupeKey?: string;           // same key within a Raft day merges into one item
  sourceId?: string;            // (added) what this post is about (match id ...). Same sourceId never counts twice
  share?: {                     // (added) privacy gate, see 4.11
    topic: string;              // a PrivacyTopic from @/core/consent
    owner?: MemberId;           // default: me
    summaryLine?: string;       // posted instead of `line` at share level 'summary'
  };
}
export interface FeedItem extends Omit<FeedPost, 'share' | 'sourceId'> {
  id: string; at: number; lastAt: number; count: number;
  displayLine: string;          // tokens filled
  reactions: Record<MemberId, ReactionId>;
}

// ---- routing (shared with meta-push; pure) -----------------------------------
export type Delivery = 'toast' | 'push-now' | 'hold-until' | 'inbox-only';
export type RouteReason =
  | 'present' | 'no-push' | 'class-off' | 'bottle' | 'low-key' | 'quiet-tide' | 'quiet-hours'
  | 'touch-budget' | 'turn-budget' | 'system-budget' | 'bundle' | 'ok';
export interface RecipientState {
  present: boolean;             // a foreground session for this member right now
  pushAvailable: boolean;       // at least one live push subscription
  tz: string;                   // IANA zone
  prefs: NotifyPrefs;
  sentToday: { touch: number; turn: number; system: number };  // pushes already sent this local day
  lastTurnPushAt: number | null;
}
export interface DigestState {
  lastSentDay: DayKey | null; lastForegroundDay: DayKey | null;
  unopenedRun: number; sentThisWeek: number; week: string; farewellSent: boolean;
}
```

### 3.2 Functions

```ts
export const notify: {
  /** Write one bottle. Resolves with the notice id as soon as the local write is queued ('' in solo float). */
  send(n: NoticeInput): Promise<string>;
  /** The thing happened: turn taken, answer revealed, gift opened. Default target: my own item. */
  resolve(tagOrId: string, o?: { for?: 'me' | 'partner' | 'both' }): Promise<void>;
  /** Local only: a toast on this phone, no document. */
  toast(t: ToastInput): void;
  /** (added) Hold toasts during an immersive or calm screen. Returns release(). */
  holdToasts(reason: string): () => void;
};

export const feed: {
  post(p: FeedPost): Promise<void>;
  react(id: string, r: ReactionId | null): Promise<void>;
  /** (added) For meta-recap: items whose first post falls in [fromMs, toMs). */
  range(fromMs: number, toMs: number): Promise<FeedItem[]>;
};

/** (added) Optional override. By default the kit lazily imports `partnerMaySee` from '@/core/consent' on the first
 *  share-gated post; while that facade does not exist, gated posts stay private. */
export function setShareResolver(fn: (topic: string, owner: MemberId) => 'private' | 'summary' | 'full'): void;

/** (added) meta-push registers "does this device have a live push subscription?". Default: false. */
export function registerPushActive(fn: () => boolean): void;

// pure, isomorphic, importable by the Worker (meta-push) from src/kits/meta-notify/logic/routing.ts
export function route(n: Notice, r: RecipientState, nowMs: number): { how: Delivery; at?: number; reason: RouteReason };
export function digestPlan(d: DigestState, ctx: { today: DayKey; week: string; bottleCount: number; prefs: NotifyPrefs; quietTide: boolean; systemSentToday: number }):
  { send: 'bottle' | 'farewell' | 'none'; next: DigestState };
export const NOTIFY_CONFIG: Readonly<NotifyConfig>;   // section 4.14
```

There is deliberately **no** function to: schedule a notice for later, read the partner's unread or waiting
count, see when or whether the partner read something, send anything about inactivity, or tell whether the partner
has a quiet tide on.

### 3.3 Hooks

```ts
export function useInbox(): {
  items: Notice[];              // all of mine from the last 14 days, not hidden, newest first, max 60
  waiting: Notice[];            // mine, actionable, unresolved; partner class first, then newest
  bottle: Notice[];             // (added) today's app news, newest first (4.9)
  unread: number;               // partner + turn class only
  markRead(id: string): void;
  markAllRead(): void;          // (added)
  hide(id: string): void;       // (added) "tuck away"
};
export function useQuietTide(): { until: number | null; set(hours: 1 | 4 | 24 | null): void };
export function useNotifyPrefs(): [NotifyPrefs, (patch: Partial<NotifyPrefs>) => void];          // (added)
export function useMutedClasses(prefix: string): [readonly NoticeClass[], (next: readonly NoticeClass[]) => Promise<void>]; // (added)
export function useToastShowing(): boolean;                                                      // (added)
export function useNoticeDelivery(noticeId: string): DeliveryState | null;                       // (added)
export function useFeed(opts?: { days?: number; limit?: number }): FeedItem[];                   // default 2, 20
export function useFeedDays(opts?: { days?: number }): {                                         // (added)
  days: { day: DayKey; label: string; items: FeedItem[] }[];
  hasEarlier: boolean; loadEarlier(): void;
};
```

### 3.4 Components and shell-mounted screens

All components are phone-first (360 to 430 px), safe-area aware, and render from the offline cache.

**`ToastHost(): JSX.Element`** — mounted once, by this kit's own `shell.ts` in the `app.overlay` slot. Renders the toast stack and starts
the notify runtime (arrival detection, launch routing, delivery marks, daily prune, digest-time toast). Nothing
else needs wiring.

- Toast anatomy: 56 px tall pill under the top safe area, 12 px side margins. Left: 36 px avatar (the sender's otter
  for partner class, the notice icon otherwise, a corked bottle when sealed). Middle: title (1 line, semibold) and
  body (1 line, muted). Whole pill is the tap target.
- Interactions: tap = mark consumed and read, navigate to `link`. Swipe up or sideways = dismiss (stays unread).
  Touch-and-hold pauses the timer.
- States: none visible when idle. If the queue overflows, one summary toast (4.5).

**`InboxScreen(): JSX.Element`** — route `/inbox`. Purpose: everything that washed up, in one finite page.

- Header: title "Bottle Post"; right side a quiet-tide button (opens `QuietTideSheet`) and an overflow menu with
  "Mark everything as seen" and "Nudge settings" (navigates to `/settings/notifications`).
- If quiet tide is on: `QuietTideChip` under the header.
- Section 1, **Waiting for you**: one card per `waiting` item: icon, `displayTitle`, body (2 lines), a primary
  "Open" button. No age, no date, no counter. Omitted when empty.
- Section 2, **Today's bottle**: `<BottleCard variant="inbox" />`. Omitted when empty.
- Section 3, **Washed up lately**: all other items of the last 14 days, grouped "Today", "Yesterday", "Earlier this
  week", "Earlier". Row: icon, title (bold while unread, with a dot), body (2 lines), soft date at the right
  (`dateLabel(..., 'soft')`). Resolved waiting items appear here with a small tick.
- End cap, always: "That's everything. Older bottles have drifted off."
- Interactions: tap a row = read + consume + navigate. Swipe left or the row's "..." button: "Tuck away" (hide)
  for ordinary rows, "Set adrift" for waiting cards (resolves it; a 5 second local toast offers Undo, which clears
  `resolvedAt`).
- Leaving the screen sets `seenThrough` to now, so dots stay visible while the member is looking.
- Deep link `/inbox?open={id}`: scrolls to that row and pulses it once.
- Empty: a floating otter on its back, "No bottles right now. Calm water.", and a "See the Wake" button.
- Loading: three skeleton rows for at most 400 ms, then the cache. Offline: a small chip "At sea. Showing what's
  on this phone."
- Error (collection unreadable): "Bottle Post is tangled in kelp." with a "Try again" button (`LABEL.tryAgain`).

**`WaitingTray(p: { max?: number; showEmpty?: boolean; plainOverflow?: boolean }): JSX.Element | null`** — horizontal row of chips for home.
`max` default 3. Each chip: icon and `displayTitle` (1 line, 220 px max width). Tap = same as an inbox row. If
there are more than `max`: a last chip "and {n} more" to `/inbox` (with `plainOverflow`, "and more in Bottle Post": no
number, used by home during welcome back). Empty: returns `null`, or with `showEmpty` a
muted line "Nothing needs you right now." A resolved chip folds into a paper boat and sails off before it
unmounts.

**`BottleCard(p?: { variant?: 'home' | 'inbox' }): JSX.Element | null`** — today's bundled class-C news. Title
"Today's bottle", a bottle illustration, up to 5 lines (icon + title), "+{n} more" to `/inbox` if longer, and a
"Cork it" button. Tap a line = read + navigate. "Cork it" empties the card. Returns `null` when the bottle is
empty. Rules in 4.9.

**`WakeFeed(p: { days?: number; limit?: number }): JSX.Element`** — compact feed for home. Defaults `days = 2`,
`limit = 8`. Day headers "Today" and "Yesterday"; rows of icon, `displayLine`, and a reaction slot. Footer link
"The whole Wake" to `/wake`; if rows were cut by `limit`, "+{n} more" above it. Empty: "Still water. Whatever
the two of you do next leaves the first ripple."

**`WakeScreen(): JSX.Element`** (added) — route `/wake`. Purpose: history by day. Shows the last 14 viewer-local
days that have items, each under a soft date label, joined by a thin wake line down the left edge. Weight-3 items
sit first in their day with a gold ripple border. A plain "Earlier" button loads 14 more days. No infinite scroll,
no filter by person. End cap at the Raft's first item: "This is where your Wake begins." Below the last loaded
day while more exist: "Small ripples settle after a season. Milestones stay." Deep link `/wake?at={id}` scrolls to
and pulses an item (looks back at most 90 days; otherwise opens at the top). Loading, offline and error states as
in `InboxScreen`.

Feed row interactions (both feed components): tap the row = navigate to `link` when present. Tap the reaction
slot or long-press the row = open the five-glyph `ReactionBar`; tap a glyph to set, tap the lit glyph to remove.

**`DeliveryStamp(p: { state: DeliveryState; size?: 'sm' | 'md'; label?: boolean }): JSX.Element`** — 14 px (`sm`)
or 18 px (`md`) glyph: a bottle outline on a dotted wake (`sending`), a bottle resting on a plank (`on-raft`), a
bottle with a small paw print (`on-their-device`). `label` adds the text. Long-press shows the text. Labels:
"Sending", "On the Raft", "On their phone". The word "read" or "seen" never appears.

**`InboxBell(p?: { onPress?: () => void }): JSX.Element`** (added) — header button to `/inbox`. Shows the waiting
count as a number (capped "9+") when there are waiting items; otherwise a plain dot when `unread > 0`; otherwise
nothing. It is exported for `meta-home`'s header. Do not contribute it to the `home.top` slot: home treats any block
there as a welcome-back card.

**`QuietTideSheet(p: { open: boolean; onClose(): void }): JSX.Element`** and **`QuietTideChip(): JSX.Element |
null`** (added) — section 4.8.

**`NotifyPrefsPanel(): JSX.Element`** (added) — mounted by `meta-settings` at `/settings/notifications`.
Section 9.

### 3.5 Usage examples

```ts
// A. Match kit: I moved, so my item is done and theirs begins.
await notify.resolve(matchId);
await notify.send({
  to: 'partner', cls: 'turn', kind: 'match.turn', moduleId: 'word-dive',
  title: 'Your move in Word Dive', titleMany: 'Your move in Word Dive ({n} plays since)',
  body: 'KELP went down for 14', link: `/f/word-dive?match=${matchId}`,
  tag: matchId, actionable: true,
});
// Match over: await notify.resolve(matchId, { for: 'both' });

// B. A wrapped gift. kind starts with 'gift.', so it is sealed by default.
await notify.send({
  to: 'partner', cls: 'partner', kind: 'gift.arrived', moduleId: 'pet-shop',
  title: `${names.me} left you something`, link: `/f/pet-shop?gift=${giftId}`,
  tag: `gift:${giftId}`, actionable: true,
});
// Partner's phone, when the gift is opened:  await notify.resolve(`gift:${giftId}`);

// C. A burst of list edits collapses by tag.
await notify.send({
  to: 'partner', cls: 'partner', kind: 'list.burst', moduleId: 'us-lists',
  title: `${names.me} added to Groceries`, titleMany: `${names.me} added {n} things to Groceries`,
  link: `/f/us-lists?list=${listId}`, tag: `list:${listId}`,
});

// D. App news for both of us; whichever phone notices first writes it, the other write is the same document.
await notify.send({
  to: 'both', cls: 'app', kind: 'report.ready', moduleId: 'meta-recap',
  title: "This week's Tide Report is in", link: `/report/${week}`, tag: `report:${week}`,
});

// E. Feed moment that merges across rounds and across both phones.
await feed.post({
  kind: 'match.done', moduleId: 'word-dive', actors: [me],
  line: '{actors} finished a round of Word Dive', lineMany: '{actors} finished {n} rounds of Word Dive',
  dedupeKey: 'word-dive.round', sourceId: matchId, link: '/f/word-dive',
});

// F. A self-care moment, shown only if I share goals.
await feed.post({
  kind: 'care.goal', moduleId: 'pet-goals', actors: [me],
  line: '{actors} finished a stretch of morning goals',
  share: { topic: 'goals', summaryLine: '{actors} looked after themselves today' },
});

// G. Delivery stamp on a note I sent.
const state = useNoticeDelivery(noticeId);
return state ? <DeliveryStamp state={state} size="sm" /> : null;

// H. Hold toasts during a breathing exercise.
useEffect(() => notify.holdToasts('pet-rituals.breath'), []);
```

---

## 4. Rules and mechanics

All times are `now()` from `@/core/sdk` (the server-time estimate, ms). "Local" means the device's zone
(`deviceZone()` from `@/core/services`); the platform's `Member` has no zone, so each member's phone also writes its
zone to its own `acks` document (`tz`) for the two uses that need the other member's: the Raft day (4.12) and push. A
**DayKey** is the member-local date with a 04:00 rollover, computed inside this kit by `dayKeyAt(ms, tz)` (the
graph forbids importing `meta-rhythm`; the rule and test vectors must match its `localDay`).

### 4.1 `send`

1. Resolve recipients. `'partner'` → the other member (none in solo float: return `''`, write nothing). `'both'` →
   me and the partner if any. A `MemberId` → itself.
2. Validate (`validateNotice`). Reject the promise with `NotifyInputError` when: `cls` is not one of the three;
   `kind` fails `/^[a-z][a-z0-9-]*(\.[a-z0-9-]+){1,3}$/`; `moduleId` is empty; `title` is empty or over 60 chars;
   `body` over 120; `titleMany` lacks `{n}`; `link` does not start with `/`; `tag` over 120 chars; `cls` is
   `'partner'` and a recipient is me.
3. Lint `title`, `titleMany`, and `body` (unless `bodyIsUserText`) with `lintCopy(..., { nudge: true })`, leaving out
   member names, the Raft's name and `quoted`. In dev and
   test builds an issue throws `NotifyCopyError` listing the rules hit. In production the notice is still sent, with
   the title replaced by the class fallback line (section 6) and the body dropped, and one `console.warn`.
4. Defaults: `actionable = false`; `actionable` forced to `false` for class `app`; `sealed` per 4.4.
5. For each recipient pick the **collapse key**:
   - with a tag: the trimmed tag. It is the same `key` a section 11 caller would use, so `notify.clear(tag)` and
     plain sends with `key: tag` meet the same item;
   - without a tag: if the cache holds an unresolved notice with the same `to`, `from`, `moduleId` and `kind`, no
     tag, and `at` within the last **120 s**, reuse its key (burst collapse); otherwise
     `~{moduleId}.{kind}.{newId()}`, which no tag can equal.
6. Build the extras document with `buildNoticeDoc(prev, input, ctx)`, where `prev` is the item with that recipient and
   key still in `core.inbox`, joined with its extras:
   - `continuing = prev exists && prev.resolvedAt is unset`;
   - `count = continuing ? prev.count + 1 : 1`; `firstAt = continuing ? prev.firstAt : now`;
   - `at = max(now, (prev?.at ?? 0) + 1)`, so a repeat is always newer and becomes unread again;
   - every other field comes from the new input; `resolvedAt` is absent;
   - the real `title` (and `body` when sealed) is kept here only when the inbox item shows other words.
7. Write in this order: `set` the extras at `extraIdFor(to, key)` (`{to}.{first 40 safe characters of key}.{FNV-1a of
   the whole key, 8 hex}`), then `notify.partner(...)` or `notify.me(...)` with the key. The extras go first so the item
   never lands without them.
8. The inbox item says what a plain reader may see: when sealed, the sealed line and no body; otherwise
   `displayTitle` and `body`. Its service `kind` is `turn` for class `turn`, `gift` for a sealed `partner` notice, and
   `info` for everything else. **Never `nudge`**: the service throttles nudges to one an hour.
9. `to: 'both'` with class `app` and a tag: skip a recipient whose item with that key already has the same title
   (the other phone noticed first), so the count does not climb to 2.
10. Return the inbox item id for the partner, or mine when only I am a recipient. Sends and resolves from one phone
    run one after the other.

**Hydrating.** A `Notice` is the inbox item joined with its extras. Extras apply only when `to` and `key` match and
`item.at <= extra.at + 10 s`; an item newer than that was re-sent through section 11 and the extras are stale. An item
with no applicable extras (sent by a feature straight through the service) becomes:

| Service kind | `cls` | `kind` | Actionable | Sealed |
|---|---|---|---|---|
| `turn` | `turn` | `core.turn` | yes | no |
| `gift` | `partner` | `gift.core` | until read | yes |
| `nudge` | `partner` | `core.nudge` | no | no |
| `info` | `partner` | `core.info` | no | no |
| any but `turn`, `from === to` | `app` | as above | no | as above |

with `count = 1`, `firstAt = at`, `tag = key`, `moduleId = feature`, `bodyIsUserText = true`.

`displayTitle` = `titleMany` with `{n}` filled when `count > 1` and `titleMany` exists, else `title`; when
`count > 1` without `titleMany` the UI adds a small "×{count}" chip.

### 4.2 `resolve`

`resolve(x, { for })` with `for` default `'me'`. For each target member T (me, partner, or both), every hydrated notice
with `to === T`, whose tag or id is `x` and which has no `resolvedAt`, gets `merge({ resolvedAt: now })` on its extras
and `notify.markRead(id)` on its item, so tile badges go out. An item without extras gets a small
`{ v, id, to, key, at, adopted: true, resolvedAt }` document instead. Resolving is idempotent; resolving an already
resolved or unknown item is a no-op. Do not use the service's `notify.clear(key)` here: it deletes the items of
**both** members.

Late resolve: if no candidate exists in the cache for T, remember `{ x, to: T, at: now }` on this device (local
storage, at most 50 entries, 24 hour life). When a matching notice later arrives with `at <= entry.at` it is
resolved at once and never toasted. A matching notice with a later `at` is a new run and is left alone.

A resolved notice leaves `waiting`, leaves the bottle, stops counting as unread, dismisses its toast if one is on
screen on any of the member's devices, and stays in "Washed up lately" with a tick. A later `send` with the same
tag starts a fresh run (`count = 1`). Removing the item through section 11 (`notify.clear`, `notify.dismiss`) removes the
notice everywhere; its extras are tidied later (4.13).

"Set adrift" in the inbox is `resolve(id)` by hand. Undo is `merge({ resolvedAt: null })` on the extras within 5 seconds.

### 4.3 Read, consumed, hidden

Kept in my private state document as `marks[id] = { a, r?, c?, h? }`, where `a` is the notice's `at` when the mark
was made. A mark applies only while `a === notice.at`; a collapsed repeat therefore clears it naturally.

- **read**: set by tapping the item anywhere, or by arriving at its link (4.5 rule 5). An ordinary item uses the
  service (`notify.markRead`). An item that still waits gets only the private mark `r`: the service deletes read items
  after 7 days, and a waiting item must keep its place and its tile badge.
- **consumed** (`c`): the router or a toast has already handled it; it never auto-routes again.
- **hidden** (`h`): tucked away from "Washed up lately". Waiting items cannot be hidden, only set adrift.
- `seenThrough`: every notice with `at <= seenThrough` counts as read.

`unread` = my notices of class `partner` or `turn` that are unresolved, not read and not hidden. App-class news
never lights the bell; it lives in the bottle. Marks for notices that no longer exist, or with `a <= seenThrough`
and no `h`, are deleted on the next write.

The service keeps `readAt` on the inbox item, which is a shared document, so it is not a secret from the sender's
phone. The promise is about the app: no function, hook, prop or screen of this kit exposes the recipient's `readAt`,
resolved, consumed or hidden state to the sender, and nobody else may build one. `useNoticeDelivery` is the only thing
a sender can ask.

### 4.4 Sealed

Default `sealed = true` when `kind` starts with one of `gift.`, `surprise.`, `capsule.`; otherwise `false`. An
explicit `sealed` wins. With the recipient's `discreet` pref on, every notice is **displayed** as sealed on toasts
and pushes (the stored flag is unchanged).

| Surface | Unsealed | Sealed |
|---|---|---|
| System push (`meta-push`) | title, body | one sealed line, no name, no body |
| Toast | avatar, title, body | corked bottle, one sealed line, no name, no body |
| Tray chip | icon, title | corked bottle, "A bottle for you" |
| Inbox row, unread | icon, title, body | wax-sealed bottle, "A bottle from {partner}" (or "A bottle for you" for app class), no body |
| Inbox row, once read or resolved | icon, title, body | icon, title, body |

The sealed line is `pick(SEALED_LINES, notice.id)` so one bottle always reads the same.

### 4.5 Toasts (recipient's phone, app in the foreground)

When a notice addressed to me enters the cache, or its `at` changes, the runtime shows a toast unless one of
these holds (checked in order; a suppressed toast changes nothing else, except in rule 5):

1. it is resolved, or a late resolve matches it;
2. it is class `app` (it goes to the bottle). A turn notice my own phone wrote for me does toast;
3. it is older than **60 s** (`now - at`), which covers catch-up after reconnect;
4. quiet tide is on, or my class toggle for its class is off;
5. I am already there: `samePlace(currentPath, link)` is true, meaning same pathname and every query pair of
   `link` present with the same value in the current URL. The notice is marked read and consumed;
6. my mark for it is already read or consumed (another of my devices handled it).

Queue: one toast visible at a time, **4.5 s** each (8 s with the device pref "Keep toasts up longer"), 240 ms
between. At most 3 queued; when a fourth arrives the queue is replaced by one summary toast "{n} bottles washed
up" linking to `/inbox`. Tapping marks consumed and read and navigates. A toast whose notice becomes resolved or
read elsewhere is removed.

`holdToasts`: while at least one hold is active, toasts queue silently (same cap of 3 and summary rule). On
release, queued toasts show if still unresolved and less than **5 minutes** old; older ones stay in the inbox.

`notify.toast(...)` uses the same host and queue, ignores quiet tide and class toggles (it is feedback for my own
action), and respects holds.

Sound and haptics: one soft two-note chime per toast (section 8) if the device sound pref is on, at most one
chime per 3 seconds; `navigator.vibrate(12)` where supported and the haptics pref is on. None during quiet tide.

### 4.6 Routing table

`route(n, r, now)` is pure. The recipient's phone uses it to decide `toast`; the Raft Durable Object (through
`meta-push`'s `decide`, which is this function) uses the rest. First matching row wins.

| # | Condition | Result | Reason |
|---|---|---|---|
| 1 | `r.present` | `toast` | `present` |
| 2 | `!r.pushAvailable` | `inbox-only` | `no-push` |
| 3 | `r.prefs.classes[n.cls] === false`, or a `muted` group that `n.moduleId` starts with holds `n.cls` | `inbox-only` | `class-off` |
| 4 | `n.cls === 'app'` | `inbox-only` | `bottle` (rides the daily digest) |
| 5 | `n.kind` in `lowKeyKinds` | `inbox-only` | `low-key` |
| 6 | `r.prefs.quietUntil > now` | `hold-until`, `at = quietUntil` | `quiet-tide` |
| 7 | quiet hours on and `inQuietHours(now, tz, start, end)` | `hold-until`, `at = nextTimeOfDay(now, tz, end)` | `quiet-hours` |
| 8 | class `partner`, `kind` starts with `touch.`, `sentToday.touch >= 2` | `inbox-only` | `touch-budget` |
| 9 | class `partner` | `push-now` | `ok` |
| 10 | class `turn`, `sentToday.turn >= 3` | `inbox-only` | `turn-budget` |
| 11 | class `turn`, `sentToday.system >= 4` | `inbox-only` | `system-budget` |
| 12 | class `turn`, `lastTurnPushAt` set and `now - lastTurnPushAt < 3 h` | `hold-until`, `at = lastTurnPushAt + 3 h` | `bundle` |
| 13 | class `turn` | `push-now` | `ok` |

Notes for the push layer (owned by `meta-push`, stated here so the table is complete): a held notice is re-routed
at its `at` time; anything resolved meanwhile is dropped; everything released together goes out as one push. A
sealed notice, or any notice for a member with `discreet` on, is pushed with a sealed line. Row 1 is why a
present partner is never pushed.

Time helpers (pure): `inQuietHours` handles ranges that cross midnight (`start > end`); `start === end` means
never. `nextTimeOfDay` finds the next local occurrence of `HH:MM` and applies one correction pass for a daylight
saving shift.

**Daily digest plan** (`digestPlan`, evaluated by `meta-push` at the member's `digestTime`):

- `send = 'none'` if `digestTime` is null, class `app` is off, quiet tide is on, `bottleCount === 0`,
  `sentThisWeek >= 5`, `systemSentToday >= 4`, or `farewellSent` is true.
- `unopenedRun` goes up by one for each digest sent on a day after which the member did not open the app before
  the next slot; opening the app sets `unopenedRun = 0` and `farewellSent = false`.
- With `unopenedRun >= 3`, send only on alternate days (skip when `lastSentDay` is yesterday).
- When the member's last foreground day is 7 or more days ago and `farewellSent` is false: `send = 'farewell'`
  (one line, section 6), set `farewellSent = true`. After that no class-C push goes out until the member returns.
  Partner and turn pushes are unaffected.
- A chosen digest time inside quiet hours is honoured: the member picked it.

### 4.7 Launch and resume routing

Run by the runtime once after boot (when the inbox has synced, or after 3 s on the cache) and on every return to
the foreground. `pickLaunchTarget` is pure.

1. **Explicit**: the URL carries `?n={id}` (the push `navigate` target is `/?n={id}`). If that notice exists, mark it
   consumed and read and navigate to its link, whatever its age or class. If it has not synced yet, wait up to 3 s;
   failing that, go to `/inbox`. The parameter is stripped with `history.replaceState`.
2. Otherwise collect **candidates**: my notices of class `partner` or `turn`, unresolved, not consumed, not read,
   with `now - at <= 60 s`. None → do nothing.
3. On a resume where the app was hidden for less than 5 s → do nothing (ordinary toast rules already cover it).
4. Target = the newest candidate; on a tie, class `partner` first.
5. If `samePlace(currentPath, target.link)` → mark read and consumed; do nothing else.
6. Quiet tide on → do nothing.
7. If this device has an active push subscription, and it is a cold start or the current path is a shell route
   (anything not under `/f/`) → **navigate** to the target's link and mark it read. This is the case the rule
   exists for: a tapped system notification that only managed to open the app.
8. Otherwise → show the target as one **arrival toast** (an ordinary toast for a bottle that landed while the app
   was hidden). Nobody is moved off a game they came back to.
9. In cases 7 and 8 every candidate is marked consumed, so nothing routes twice.

Outside the 60 s window nothing is routed; the item is the first chip in the tray and one tap away.

### 4.8 Quiet tide and quiet hours

- `useQuietTide().set(h)` writes `quietUntil = now + h hours` (or `null`) to my private prefs. Options: 1, 4, 24.
- While on: no toasts, no chimes, no push. Bottles still land in the inbox and tray; the bell still updates.
  Delivery marks still go out, so the sender's stamp behaves exactly as usual. Nothing in any shared document
  changes. The partner cannot tell. (`prefs` is private to the member; only the Worker reads it, for push.)
- When it ends while I am in the app (or the next time I am): if at least one partner or turn notice arrived
  during it and is still unread, one local toast "While the tide was quiet, {n} bottles washed up" to `/inbox`.
  Never a replay of individual toasts.
- `QuietTideSheet`: title "Quiet tide"; three buttons "An hour", "Four hours", "Until this time tomorrow"; when
  active, the end time as a clock time ("Quiet until 4:10 pm") and an "End quiet tide" button; footnote "Bottles
  still land in Bottle Post. Nothing chimes. Nobody is told." No countdown is ever shown.
- `QuietTideChip`: a small moon-and-wave chip "Quiet until 4:10 pm" (adds the weekday when it ends tomorrow); tap
  opens the sheet. Returns `null` when off.
- Quiet hours (default 21:30 to 08:00, on) affect **push only**. In-app toasts still show at night, because the
  member is there.

### 4.9 The daily bottle

- Contents: my class-`app` notices that are unresolved, not read, with `at > bottleCorkedAt` and no older than
  **7 days**. Newest first. The card shows 5; the rest are behind "+{n} more".
- Repeats collapse by tag like any notice (one line for "expedition back", however many times it is written).
- "Cork it" sets `bottleCorkedAt = now`. The lines remain in "Washed up lately" as read.
- A feature can retire its own line with `notify.resolve(tag)` (the expedition was collected).
- Arrival: the first time on a local day that the card renders with at least one line, it plays the cork-pop
  animation once (`bottleSeenDay`). App news never toasts on arrival.
- Senders of class `app` news ask `shouldHoldAppNotice(kind)` from `@/core/days` themselves before sending; this kit
  cannot import `meta-rhythm`.
- One exception: if `digestTime` is set and the app is in the foreground when the local clock passes it with a
  non-empty bottle, one toast "Today's bottle washed up" (once per local day, `digestToastDay`).
- An empty bottle shows nothing anywhere. There is never a "nothing new" message.

### 4.10 Delivery marks

- `sending`: the inbox item's document is `pending` in the SDK (my write is not confirmed yet).
- `on-their-device`: `acks/{to}.got[id] === notice.at` (`id` and `at` of the inbox item).
- `on-raft`: otherwise.
- `useNoticeDelivery` returns `null` unless `from === me` and `to !== me`.

Writing marks: whenever a notice with `to === me` and `from !== me` enters my cache or changes `at`, the runtime
queues `got[id] = at` and flushes with one merge after 1.5 s. The map keeps the 40 entries with the largest
values; dropped keys are merged as `null`. The stored value is the notice's own `at`, never the time of arrival,
so the document holds no last-seen information. Marks are written during quiet tide and while ashore. They say
"reached a phone", nothing about attention.

For documents that are not notices (chat messages), features pass `sending` while the SDK document is `pending` and
`on-raft` after; `on-their-device` exists only for the notice they sent alongside.

### 4.11 Feed: posting

`feed.post(p)` in order:

1. **Silence.** If `moduleId` is in `feedSilentModules` or `kind` starts with a `feedSilentKindPrefixes` entry
   (`repair.`, `conflict.`, `journal.`, `raft-check.`), write nothing and resolve. Conflict and repair tools leave
   no trace in the Wake.
2. **Share gate.** If `p.share` is set: `level = resolver(topic, owner ?? me)`. The resolver is the one given to
   `setShareResolver`, else `partnerMaySee` from `@/core/consent`; with neither, the level is `'private'`. `private` →
   write nothing. `summary` → use `summaryLine` as the line, drop `lineMany` and `link`; if there is no `summaryLine`,
   write nothing. `full` → as given.
3. **Validate and lint.** `kind` as for notices; `line` 1..90 chars; `lineMany` contains `{n}`; `actors` non-empty;
   `dedupeKey` at most 80 chars; `lintCopy` (ordinary mode) on `line`, `lineMany`, with the same words left out as in 4.3. Dev and test: throw
   `FeedInputError`. Production: drop the post with a warning.
4. **Caps** (counted in the cache for the current Raft day, 4.12): if the day already holds **24** items, a
   weight-1 post that would create a new item is dropped; if this module already has **6** weight-1 items that day,
   likewise. Merges into an existing item and weights 2 and 3 always land.
5. **Write.** Two documents, extras first:
   - **Key.** No `dedupeKey`: `wake:{newId()}`. With one: `wake:{bucket}:{dedupeKey}`. It is the activity item's `key`,
     and the extras id is derived from it (`d.` + safe token + hash).
   - **Extras** (`meta-notify.moments`): `merge` the full document when the moment is not in the cache (a merge, because
     the other phone may be posting it at the same time). When it is, `merge` only `kind`, `moduleId`, `line`,
     `lineMany`, `icon`, `link`, `lastAt = now`, `weight = max(cached, new)`, `actorIds.{id} = 1` for each actor (or
     `raft = true`) and `sources.{sourceKey(sourceId ?? newId())} = 1`. If the cached moment already has 40 sources
     and this one is new, `inc` `extra` by 1 instead.
   - **Item**: `activity.post({ feature: moduleId, text, together, icon, link, key })`. A keyed post is written once
     and never bumped, so the merged line, count and `lastAt` come from the extras; a second post is a harmless no-op.
   - `text` is a **predicate** for screens that read `useActivity` ("You …", "Sam …", "You two …"), made by
     `predicateOf`: from `'{actors} rest'` or `'We rest'` take `rest`, without its closing full stop, with
     `together = true` for `'raft'`, several actors or "We". A line that opens with the members' own names
     ("Sam and Alex finished …", "Sam left …") gives its remainder the same way. A line about somebody other than the
     poster, or with other open placeholders, becomes "left a ripple in the Wake". Prefer `{actors}` in every line.
   - A section 11 post without extras is shown as a weight-1 moment: line `'{actors} ' + text`, actors `'raft'` when
     `together`, else its author, count 1. Reactions to it go to an extras document `x.{item id}`.

`count = number of keys in sources + extra`. Because sources are keyed, both phones posting the same `sourceId`
(the same finished match) count once, and offline replays are harmless. An actor is never `[]`; `'raft'` is the way to
say "both of us".

`displayLine`: take `lineMany` with `{n}` when `count > 1` and it exists, else `line` (the UI adds a "×{count}"
chip when `count > 1` without `lineMany`). `{actors}` becomes `joinList` of the actors' current display names in
alphabetical order, or "We" when the item is a Raft item. Names are filled at render time, so a rename never
leaves stale text. The viewer is named like anyone else; lines never switch to "you". Lines are sentences: if the
filled line has no closing punctuation, the kit adds a full stop, so section 11 posts and older lines read alike.

Feed lines name the act, never the content: no note text, answers, list item names or mood values. Features own
this rule; the 90-character limit and lint back it up. The limits in 4.14 are hard limits (over them the call fails);
`LIMITS` in `@/core/copy` are the shorter lengths to write to.

### 4.12 Feed: days, order, finiteness

- **Raft day (bucket)** for dedupe and caps: `dayKeyAt(now, tz of the anchor member)`, the anchor being the member
  with the lexicographically smaller id, read from that member's `acks.tz` (this phone's own zone until it is known).
  Both phones compute the same bucket wherever they are; before the zone has synced once, a moment near 04:00 may
  land twice, which is harmless.
- **Display day**: `dayKeyAt(item.at, viewer tz)`. Labels: "Today", "Yesterday", then `dateLabel(day, 'soft')`.
- **Order inside a day**: weight 3 first (at most three pinned; further ones fall in line), then `lastAt`
  descending.
- **Home** shows exactly two display days, today and yesterday, cut at `limit` (today first). It never reaches
  further back.
- **`/wake`** pages by 14 display days with an explicit button.
- **Months**: activity collections are cut by UTC month. Load the current and previous month for home and for posting,
  and one more month at a time for "Earlier", back to the month the Raft was created. The same key in two months
  counts once.
- **Retention** (lazy prune, 4.13): weight 1 for 90 days, weight 2 for 400 days, weight 3 for good.

### 4.13 Reactions, pruning, housekeeping

Reactions: five fixed ids. One per member per item. `feed.react(id, r)` merges `reactions.{me} = r` (`null`
removes the key); it does nothing if the item is not in the cache. Either partner may react to any item. When my
reaction on an item goes from none to some, the kit sends the partner one low-key notice: class `partner`, kind
`wake.react`, tag `wake.react`, title "{me} left a reaction on the Wake", `titleMany` "{me} left {n} reactions on
the Wake", link `/wake?at={id}`. It is never pushed (low-key kind), collapses to one inbox line, and is not sent
when changing or removing a reaction. There is no "seen by" on feed items.

Pruning runs once per device per local day, 20 s after launch, online and in the foreground, at most 60 deletes a
run, besides what the service's own sweep removes:

- inbox: retention belongs to the service, and the kit only calls `notify.sweep()`: my items read more than 7 days ago,
  unread ones older than 30 days, and anything beyond my newest 100. So "Washed up lately" holds unread and recent items for
  up to 14 days and read ones for 7. A waiting item leaves after 30 days without a word; its feature still shows the turn.
- extras of **my** notices whose item is gone and which are more than a day old: delete.
- feed: delete by the retention table using `at`: the activity item first (`activity.remove`), then its extras. Posts
  made straight through section 11 are not this kit's to delete.

Extras missing `v`, with an unknown `v`, or failing a shape check are ignored by every hook (forward
compatibility, and protection against a merge that landed on a pruned document).

### 4.14 Config (`src/kits/meta-notify/config.ts`)

```ts
export const NOTIFY_CONFIG = {
  limits: { title: 60, body: 120, tag: 120, feedLine: 90, dedupeKey: 80 },
  burstWindowMs: 120_000,
  toast: { ms: 4_500, longMs: 8_000, gapMs: 240, maxQueue: 3, freshMs: 60_000, heldFreshMs: 300_000, chimeGapMs: 3_000 },
  launch: { windowMs: 60_000, minHiddenMs: 5_000, explicitWaitMs: 3_000 },
  quietHoursDefault: { on: true, start: '21:30', end: '08:00' },
  quietTideHours: [1, 4, 24],
  budget: {                                  // overview 7.7; enforced by route() and meta-push
    touchPushPerDay: 2, turnPushPerDay: 3, turnPushGapMs: 3 * 3_600_000,
    appPushPerDay: 1, appPushPerWeek: 5, systemPushPerDay: 4,
  },
  digest: { suggestedTime: '18:30', unopenedBeforeHalving: 3, quietDaysBeforeFarewell: 7 },
  bottle: { maxLines: 5, maxAgeDays: 7 },
  inbox: { recentDays: 14, maxRows: 60 },   // retention is the service's (4.13)
  feed: {
    homeDays: 2, homeLimit: 8, pageDays: 14, maxPerDay: 24, maxWeight1PerModulePerDay: 6,
    maxSources: 40, maxPinnedPerDay: 3, keepDays: { 1: 90, 2: 400, 3: null }, deepLinkLookbackDays: 90,
  },
  acks: { keep: 40, debounceMs: 1_500 },
  prune: { delayMs: 20_000, maxDeletesPerRun: 60 },
  sealedKindPrefixes: ['gift.', 'surprise.', 'capsule.'],
  lowKeyKinds: ['wake.react'],
  feedSilentKindPrefixes: ['repair.', 'conflict.', 'journal.', 'raft-check.'],
  feedSilentModules: ['us-raft-check'],
  dayRolloverHour: 4,
} as const;
```

### 4.15 Edge cases

- **Same tag, different content.** The newest input replaces every field; the count continues.
- **A repeat arrives while I am reading the inbox.** The row moves to the top, turns unread, and shows the new
  count.
- **Offline send.** Written to the local cache and the SDK's outbox with the local server-time estimate; the
  stamp shows `sending`. A send and a resolve made offline apply in order when the outbox flushes.
- **Two devices for one member.** Both may toast; reading on one removes the toast on the other. Marks merge by
  key.
- **Rename.** Notice titles keep the name they were written with; feed lines re-fill from current names.
- **Travel.** Quiet hours and digest time follow the member's current stored zone.
- **A notice arrives already resolved.** No toast, shown with a tick.
- **Unknown recipient id.** `NotifyInputError`.
- **The partner leaves the Raft / recovery re-pair.** Notices addressed to a member id that no longer exists are
  ignored by hooks and pruned by age.
- **Long text.** Titles wrap to 2 lines in the inbox, 1 in toasts and chips, with an ellipsis.

---

## 5. Data model

Collections (all under the module namespace):

```ts
// core.inbox/{id}              owned by the service (docs/api/services.md); read here, written only through it

// meta-notify.notices/{extraIdFor(to, key)}      shared; what a bottle has beyond its inbox item
interface NoticeExtraDoc {
  v: 1; id: string;
  to: MemberId; from: MemberId;
  cls: 'partner' | 'turn' | 'app';
  kind: string; moduleId: string;
  key: string;                  // the inbox item's key (its id when it has none)
  tag?: string;                 // absent for untagged sends
  title?: string; body?: string;   // only when the inbox item shows other words (sealed, or titleMany filled)
  titleMany?: string; bodyIsUserText?: boolean; icon?: IconSpec;
  actionable: boolean; sealed: boolean;
  count: number; at: number; firstAt: number;
  resolvedAt?: number;
  adopted?: true;               // made by resolve() for a section 11 item: only v, id, to, key, at, resolvedAt
}

// meta-notify.state/{memberId}   PRIVATE
interface NotifyStateDoc {
  v: 1;
  seenThrough: number;
  marks: Record<string, { a: number; r?: number; c?: 1; h?: 1 }>;
  bottleCorkedAt: number;
  bottleSeenDay?: DayKey;
  digestToastDay?: DayKey;
  quietFrom?: number;            // when the current quiet tide began, for the summary toast
  lastForegroundDay?: DayKey;    // written by this kit on every foreground; meta-push reads it into DigestState
}

// meta-notify.prefs/{memberId}   PRIVATE, or {memberId}.{random}
// Anybody aboard can write any id, and a private document the partner made under mine would shut me out of it. So mine
// are the documents I created under either form; the newest `updatedAt` speaks (the smaller id on a tie). A first save
// claims {memberId} with compare-and-set when online; when that is refused, or at sea, it goes to {memberId}.{random}.
interface NotifyPrefsDoc extends NotifyPrefs { v: 1; updatedAt: number }

// meta-notify.acks/{memberId}    shared; written only by that member
interface AcksDoc { v: 1; got: Record<string /* noticeId */, number /* notice.at */>; tz?: string }

// meta-notify.totals/raft        shared counters, atomic inc, Raft-wide only
interface WakeTotalsDoc { moments?: number; reactions?: number }

// core.activity.<YYYY-MM>/{id}   owned by the service

// meta-notify.moments/{id}       shared; what a Wake line has beyond its activity item
interface MomentExtraDoc {
  v: 1; id: string; key: string /* the activity item's key */; by: MemberId;
  kind: string; moduleId: string;
  line: string; lineMany?: string; icon?: IconSpec; link?: string;
  weight: 1 | 2 | 3;
  actorIds: Record<MemberId, 1>; raft?: true;
  dedupeKey?: string; bucket: DayKey;
  at: number; lastAt: number;
  sources: Record<string, 1>; extra?: number;
  reactions?: Record<MemberId, ReactionId>;
}
// meta-notify.moments/x.{item id}   reactions on a section 11 post
interface AdoptedMomentDoc { v: 1; id: string; adopted: true; itemId: string; reactions?: Record<MemberId, ReactionId> }
```

Device-local (via `@/core/prefs`, not synced): `notify.longToasts` (boolean), `notify.lastPruneDay` (DayKey),
`notify.lateResolves` (array).

| Operation | Write |
|---|---|
| send | `set` the extras, then `notify.partner` / `notify.me` with the key |
| resolve, undo | `merge` `resolvedAt` on the extras; resolve also `notify.markRead` |
| read, consume, hide, mark all seen, cork | `merge` into my private state; `notify.markRead` for items that do not wait |
| prefs, quiet tide | `merge` into my private prefs |
| delivery marks | debounced `merge` into my `acks` |
| feed post | `merge` the extras, then `activity.post` with the key; `inc` on `extra` past 40 sources |
| react | `merge` `reactions.{me}` |
| prune | `notify.sweep`, `activity.remove`, `del` on extras |

Private documents: `state/*`, `prefs/*`. Compare-and-set: the first save of the prefs. Ephemeral channel traffic:
none. Presence: read only by `route` callers (the phone knows its own foreground state; the Durable Object knows
the recipient's).

Subscriptions: `core.inbox`, `meta-notify.notices`, `.state`, `.prefs`, `.acks` and `.moments` whole (the SDK has no range
subscriptions; collapse, the service's cap and pruning keep them small), and `core.activity.<month>` for the months on
screen. Filter in memory.

**Platform adapter.** All platform access goes through `src/kits/meta-notify/platform.ts`, the only file that
imports `@/core/sdk` and `@/core/services`. It needs: both members from `session`; `now`, `newId` and `deviceZone`;
`get` / `list` / `load` / `subscribe` / `set` / `merge` / `inc` / `del` from `db` (with the `private` option; `null` in a
merge deletes a key; `doc.pending` for unconfirmed writes); the `notify` and `activity` services; online state;
foreground state with a resume event; current path and `go`; and device prefs. `platform.fake.ts` exports
`createFakePlatform()`: an in-memory Raft
with two members, one shared document store, per-member private stores, and a manual clock, used by every test
and usable as a two-phone harness.

---

## 6. Content needed

This kit ships about 70 strings in `strings.ts` (ordinary lint) and `nudgeStrings.ts` (lint in nudge mode: every
line that can appear on a toast or a lock screen). Tone: warm, short, describes what is there. The builder writes
the full set; these are the patterns.

**Sealed lines** (8 needed, picked by notice id; nudge lint):

1. "A bottle washed up"
2. "Something bobbed in for you"
3. "A cork just popped up beside the Raft"
4. "There's a bottle with your name on it"
5. "Something small floated in"
6. "A little something drifted your way"

**Fallback titles** (3, one per class, used when a feature's copy fails lint in production): partner "Something
from {partner}"; turn "Something's ready on the Raft"; app "A bit of news from the Cove".

**System toasts and summaries** (nudge lint): "{n} bottles washed up" · "While the tide was quiet, {n} bottles
washed up" · "Today's bottle washed up" · "Set adrift" (with Undo) · "Tucked away".

**Digest and farewell lines** for `meta-push` to use (nudge lint): "Today's bottle: {n} bits of news from the
Cove" · farewell, sent once: "The Cove is here whenever you like."

**Reaction notice**: "{me} left a reaction on the Wake" / "{me} left {n} reactions on the Wake".

**Screen copy**: titles "Bottle Post", "Waiting for you", "Today's bottle", "Washed up lately", "The Wake", "Quiet
tide"; empty and end-cap lines from section 3.4; delivery labels "Sending", "On the Raft", "On their phone", "At
sea. It'll go when you're back in range."; reaction labels "Heart", "Laugh", "Wow", "Proud of you", "Hug"; prefs
labels from section 9.

**Kind names** this kit knows or reserves: `wake.react`, `bottle.daily`; prefixes with built-in meaning:
`gift.`, `surprise.`, `capsule.` (sealed by default), `touch.` (touch budget), `repair.`, `conflict.`,
`journal.`, `raft-check.` (feed-silent).

**Reference notice copy for feature authors** (goes in the kit README; features write their own, 10 examples
wanted):

| Class | Kind | Title | Note |
|---|---|---|---|
| partner | `note.new` | "{partner} tucked a note in a bottle" | never the note text |
| partner | `touch.chirp` | "{partner} chirped at you" | |
| partner | `gift.arrived` | "{partner} left you something" | sealed, actionable |
| partner | `list.burst` | "{partner} added {n} things to Groceries" | tag per list |
| turn | `match.turn` | "Your move in Word Dive" | tag = match id, actionable |
| turn | `question.reveal` | "Both clamshells are ready to open" | actionable |
| turn | `scene.ready` | "The next scene is set" | |
| app | `voyage.back` | "Back from the Tall Green with something for you" | |
| app | `season.beat` | "First frost reached the Cove" | |
| app | `report.ready` | "This week's Tide Report is in" | `to: 'both'` |

**Lines that must fail nudge lint** (kept as a test fixture; these are the class-D shapes): "Sam is waiting for
you" · "You haven't answered today's question" · "Don't lose your Tide Chart" · "Your otter misses you" · "Last
chance to play today" · "It's been 3 days since your last visit" · "Sam hasn't opened your note" · "Only 2 hours
left". Lint them with `names: ['Sam', 'Alex']`; without the names the two "Sam" lines can pass. `send` and `post`
always pass both members' current names.

**Reference feed lines** (README, 10 wanted):

1. "We opened both clamshells on a question." (raft, weight 2; never "today" in a stored line)
2. "{actors} finished a round of Word Dive." / "{actors} finished {n} rounds of Word Dive."
3. "We reached Bond level 7." (weight 3; posted by `meta-economy`)
4. "{actors} ticked the last thing off a list."
5. "We held paws."
6. "{actors} came back from an expedition with something striped."
7. "We reached 25 Together Days." (weight 3)
8. "{actors} hung a new lantern on the Lantern Coast."
9. "We cleared the Kelp Maze together." (weight 2)
10. "{actors} tucked a note in a bottle."

---

## 7. Rewards, notifications, feed moments, stats

- **Rewards**: none. Nothing here pays Shells, Pearls or Bond XP. Opening the inbox, reading, reacting and
  corking the bottle are free of reward by design (no reward for merely showing up).
- **Notices this kit sends itself**: only `wake.react` (4.13). Everything else comes from features.
- **Feed moments this kit posts**: none.
- **Counters** (Raft totals only, never per person): `meta-notify.totals/raft` has `moments` (+1 for each new Wake moment
  of weight 2 or 3) and `reactions` (+1 when a reaction goes from none to some), written with `db.inc`. There is no
  `stats.bump`; `meta-keepsakes` and `meta-recap` read this document.
- **Budgets** it defines for others: section 4.14 `budget` and `digest`.
- **Double toasts**: the shell's `useInboxToasts` (`src/core/shell/frame/Watchers.tsx`) already toasts new inbox items.
  With `ToastHost` mounted every bottle would show twice, once ignoring quiet tide and seals. File
  `docs/requests/meta-notify--inbox-toasts.md` asking the shell to step aside while this kit's overlay is mounted.
- **Badge**: `meta-push` sets the icon badge from `useInbox().waiting` filtered to items whose `from` is the
  partner.

---

## 8. Juice and delight

- **Toast in**: the pill drops 16 px with a spring (240 ms) while two thin ripple rings spread behind it; the
  sender's otter avatar pops up from the pill's lower edge and blinks once. Out: 180 ms slide up and fade.
- **Sealed toast**: a corked bottle rocks twice (±6 degrees, 500 ms). No avatar.
- **Chime** (`sfx.tone` and `sfx.play` from `@/core/fx`, which follow the device sound pref): two sine notes, 660 Hz
  then 880 Hz, 90 ms each, 10 ms attack, gain 0.08. Sealed: a cork pop, a 30 ms noise burst through a 1.2 kHz
  band-pass followed by a 300 Hz, 60 ms thump.
- **Resolve**: the tray chip folds (scaleX to 0.6, 120 ms), becomes a paper boat glyph and sails off to the right
  on a small sine path (300 ms).
- **Bottle card**: once a day the cork pops 14 px up and a scroll unrolls downward to reveal the lines (900 ms
  total). "Cork it": the cork drops back and the card bobs away.
- **Reactions**: glyphs are small SVGs drawn in code (heart, laughing otter face, starburst, raised paw, two paws
  meeting), ringed in the reacting member's colour. Setting one: scale 0.6 → 1.15 → 1 in 260 ms with five 3 px
  droplets. The partner's reaction arriving live floats up 10 px into its slot. `navigator.vibrate(8)` where
  supported.
- **The Wake**: a thin wavy line down the left margin links the rows like a trail. Weight-3 rows have a slow
  shimmer on a gold ripple border (4 s loop).
- **Delivery stamp**: the bottle bobs 2 px while `sending`; settles onto the plank with a small squash; the paw
  print presses in with a 150 ms fade.
- **Empty inbox**: the member's own otter floats on its back and slowly turns.
- Reduced motion (device pref or `prefers-reduced-motion`): every effect becomes a 150 ms fade; no shimmer, no
  bobbing.

---

## 9. Accessibility and settings

Accessibility:

- Toast stack is `role="status"` with `aria-live="polite"`; it never takes focus and never covers the bottom
  controls. Timer pauses on touch and on focus. "Keep toasts up longer" raises 4.5 s to 8 s.
- Every swipe action has a visible "..." button alternative. Tap targets are at least 44 by 44 px.
- Unread is shown by a dot **and** bold text; reactions have text labels and `aria-pressed`; the delivery stamp
  has an accessible name equal to its label.
- Text follows the system font size; rows grow in height instead of clipping. Contrast meets WCAG AA in both
  themes.
- Day groups are headings; the tray and feed are lists with list semantics.
- No information is carried by sound alone.

Settings (`NotifyPrefsPanel`, mounted by `meta-settings`; all private to the member):

| Row | Control | Default | Explanation line |
|---|---|---|---|
| From {partner} | switch (`classes.partner`) | on | "Notes, touches and gifts chime as they arrive." |
| Your turn | switch (`classes.turn`) | on | "Moves and reveals, gently bundled." |
| The daily bottle | time picker (`digestTime`) with "Off" | off | "App news in one bottle a day, at a time you pick." Choosing a time turns `classes.app` on; "Off" turns it off. |
| Quiet hours | switch plus two time pickers | on, 21:30 to 08:00 | "Nothing rings your phone between these times." |
| Keep it discreet | switch (`discreet`) | off | "Banners say only that a bottle washed up." |
| Quiet tide | button, opens `QuietTideSheet` | off | "A private hush for an hour, four, or a day." |
| Keep toasts up longer | switch (device pref) | off | |

Footer: "These are yours alone. {partner} isn't told what you choose here." Turning a class off stops its toasts
and pushes; bottles of that class still land in Bottle Post.

---

## 10. Acceptance checklist

1. `NoticeClass` has exactly three members; `validateNotice` rejects any other class at run time; the kit exports
   no way to schedule a notice, read the partner's unread or waiting state, or see whether something was read.
2. Sending five notices with the same tag to the same recipient yields one `core.inbox` item and one extras document with
   `count === 5`, the newest title and body, and one tray chip. An item sent with the service's own `notify.partner`
   appears in Bottle Post too, by the table in 4.1.
3. `notify.resolve(tag)` removes the item from `waiting` on both of the member's devices, dismisses its toast, and
   a later send with the same tag starts again at `count === 1`.
4. A resolve that arrives before its notice (late resolve) prevents the toast and marks the notice resolved on
   arrival.
5. Untagged notices of the same module and kind within 120 s collapse; the same pair 121 s apart do not.
6. Every row of the routing table in 4.6 has a unit test, including quiet hours that cross midnight and the
   3-hour turn bundle.
7. A notice with `kind: 'gift.arrived'` shows a sealed toast and tray chip (no name, no title), a sealed inbox row
   until tapped, and the real title afterwards. With `discreet` on, an ordinary notice toasts as sealed.
8. Copy that fails `lintCopy({ nudge: true })` throws in dev and test; all eight class-D fixture lines fail.
9. With quiet tide on, no toast or chime fires, the bell and tray still update, the sender's `DeliveryStamp` still
   reaches `on-their-device`, and no shared document differs from the same run without quiet tide.
10. `DeliveryStamp` shows `sending` while the write is queued offline, `on-raft` after the server accepts it, and
    `on-their-device` after the recipient's phone syncs. The `acks` document stores no arrival times.
11. No document of this kit that the partner can read contains read, consumed or hidden state, and no API or screen shows
    the sender the service's `readAt`.
12. `BottleCard` shows only app-class news, at most 5 lines, plays its arrival animation once per local day,
    empties on "Cork it", and renders nothing when empty.
13. `feed.post` twice with the same `dedupeKey` on one Raft day gives one item whose line uses `lineMany` with
    `{n} = 2`; the same `sourceId` posted from both phones counts once.
14. A post from `us-raft-check`, or with a `repair.` kind, writes nothing. A post with `share` writes nothing at
    level `private` (and when no resolver is registered), the `summaryLine` at `summary`, the line at `full`.
15. Reactions: one per member per item, tap again removes, the partner's phone updates live, and the partner gets
    one collapsed, never-pushed `wake.react` notice.
16. `WakeFeed` on home never shows items older than yesterday (viewer-local, 04:00 rollover); `/wake` pages 14
    days at a time with a button and has a real end.
17. Launch routing: with `?n={id}` the app lands on that notice's link at any age; without it, a partner notice 30
    s old routes on a cold start only when push is active on the device, otherwise appears as one arrival toast; a
    notice 90 s old does neither.
18. Everything renders from the offline cache with the network off; sends made offline go out in order on
    reconnect. While the app is open an arriving bottle shows exactly one toast (the shell's own stays silent).
19. All strings pass the shared copy lint; toast and lock-screen strings pass in nudge mode. No countdowns, no
    ages on waiting items, no per-person counts anywhere.
20. **Two-phone scenario.** Phones A and B are paired and both open. (a) A sends an actionable turn notice: B gets
    an otter toast within 2 s and a tray chip; A's stamp reaches `on-their-device`. (b) B backgrounds the app; A
    sends three more with the same tag: B's inbox still has one item, `count === 4`; A sees only `on-raft`. (c) B
    turns on quiet tide for an hour and reopens: no toast, tray chip present, A's view unchanged. (d) B takes the
    turn; the feature calls `resolve` then `send` to A: B's chip sails away, A gets a toast. (e) Both finish and
    each phone posts the same `sourceId` to the feed: one Wake line on both phones. A reacts with a heart: it
    appears on B's Wake within 2 s and B's inbox gains one "left a reaction" line. (f) A goes offline, sends a
    note, sees `sending`; back online it reaches B.

---

## 11. Build notes

**Size:** L, about 2,600 lines including tests. One engineer, one focused session, if the pure logic is written
first against the fake platform.

**Suggested files** (`src/kits/meta-notify/`):

| File | Contents | Approx. lines |
|---|---|---|
| `index.ts`, `notify.public.ts`, `feed.public.ts` | exports for `@/core/notify` and `@/core/feed` | 60 |
| `types.ts`, `config.ts` | sections 3.1, 4.14, 5 | 170 |
| `platform.ts`, `platform.fake.ts` | adapter; `createFakePlatform()` (never bundled) | 300 |
| `shell.ts`, `shell/*.tsx`, `dev/demo.html` | shell routes and overlay; the two-phone demo page | 80 |
| `strings.ts`, `nudgeStrings.ts` | section 6 | 110 |
| `logic/ids.ts` | `slug`, FNV-1a, `noticeIdFor`, feed ids | 50 |
| `logic/time.ts` | `dayKeyAt`, `inQuietHours`, `nextTimeOfDay` | 80 |
| `logic/validate.ts` | notice and feed validation, lint calls, sealed default | 110 |
| `logic/notice.ts` | `buildNoticeDoc`, burst match, resolve targets, late resolves, hydrate, sealed view, `waiting` / `unread` / `bottle` selectors | 230 |
| `logic/routing.ts` | `route`, `digestPlan` (no DOM, no SDK imports; the Worker imports it) | 150 |
| `logic/launch.ts` | `samePlace`, `pickLaunchTarget` | 80 |
| `logic/feed.ts` | post pipeline, caps, count, `displayLine`, grouping and order | 220 |
| `logic/prune.ts` | selection of documents to delete | 60 |
| `store/*.ts` | inbox, state, prefs, acks, feed stores and hooks | 330 |
| `runtime/runtime.ts` | arrival detection, toast queue, holds, launch routing, ack flush, prune, digest toast | 240 |
| `ui/*.tsx` | `ToastHost`, `InboxScreen`, `NoticeRow`, `WaitingTray`, `BottleCard`, `WakeFeed`, `WakeScreen`, `FeedRow`, `ReactionBar`, `DeliveryStamp`, `InboxBell`, `QuietTideSheet`, `NotifyPrefsPanel`, `art.tsx` | 750 |
| `__tests__/*.test.ts` | below | 500 |

**Pure units that need tests:** tag collapse and burst collapse (`buildNoticeDoc`, id rules); resolve, late
resolve and re-run after resolve; the routing table row by row; `inQuietHours` and `nextTimeOfDay` (vectors:
21:30 to 08:00 is true at 23:00 and 07:59, false at 08:00 and 21:29; equal start and end is never; a
daylight-saving night); `dayKeyAt` (03:59 belongs to the previous day, 04:00 to the new one); `digestPlan`
(halving after three, farewell after seven, weekly cap); `pickLaunchTarget` and `samePlace`; sealed view per
surface; validation and the class-D fixture; feed dedupe, `sourceId` idempotency, source cap, caps per day and
per module, share gate, silent modules, ordering and pinning, `displayLine` tokens; bottle selection and corking;
prune selection; a two-member scenario on the fake platform that replays checklist item 20.

**Shell wiring (`shell.ts`, `defineShell`):** routes `/inbox` → `InboxScreen`, `/wake` → `WakeScreen` (also at
`/activity`, the built-in screen's address), and `/settings/notifications` → `NotifyPrefsPanel` with a low `priority` so
`meta-settings` wins; block `app.overlay` → `ToastHost`. Nobody else has to call anything. `meta-home` places
`WaitingTray`, `BottleCard`, `WakeFeed` and `InboxBell`. `src/core/notify/index.ts` and `src/core/feed/index.ts` are
folders with re-exports only.

**Requests to others:**

- Shell: silence `useInboxToasts` while `ToastHost` is mounted (section 7).
- Lead, for `meta-push`: a way for the Durable Object to read a member's private `prefs` and `state` documents.
- `meta-voice`: nudge-mode lint must fail the eight fixture lines in section 6 and pass "Waiting for you" as a
  screen label.
- `meta-push`: listen to `core.inbox` joined with `meta-notify.notices` (there is no `meta-notify.inbox`); use `route` and
  `digestPlan` unchanged; take a member's zone from its `acks.tz`; own and store the counters in `RecipientState` and
  `DigestState` (only `lastForegroundDay` comes from this kit's state document); call `registerPushActive(fn)`; use
  `/?n={id}` as the `navigate` target.
- `meta-rhythm`: keep `localDay` identical to `dayKeyAt` (shared vectors).

**Risks:**

- Two documents per bottle can part ways (one write refused, a section 11 re-send). Mitigation: extras first, the 10 s
  rule, and the hydration table, which gives every bare item a sensible form.
- Last-write-wins on a collapsed notice when both phones write the same id at once can lose one count. Harmless;
  the item still exists and is unread.
- Server-time estimates on an offline phone can order a notice slightly early. The 60 s toast window then skips
  the toast; the item is still in the tray.
- Read state in one private document could grow. Mitigation: `seenThrough` plus mark clean-up on every write.
- Auto-navigation on launch can surprise. Mitigation: it needs active push or an explicit `?n=`, a 60 s window,
  and never fires inside a feature route on resume.

**Review gate (overview 13):** no decay, no counter that falls, nothing that shows which partner did less, no
read receipts or last-seen, no reward for opening, nothing that expires except small feed lines settling after 90
days (stated on screen; milestones stay), no blocking screen, no countdown.

**v1 (must have):** `send` with tag and burst collapse, `resolve`, sealed, lint gate; inbox screen, tray, bell;
toasts with holds; launch routing; prefs panel, quiet hours config, quiet tide; daily bottle; delivery marks and
stamp; feed with dedupe, caps, share gate, silence list, five reactions, home feed and `/wake`; `route` and
`digestPlan` as tested pure functions; pruning.

**Later:** feed search; per-kind mute; resurfacing old moments ("a year ago in your Wake"); a private switch to
stop sending delivery marks; filter the Wake by pillar; grouping several different turn items into one tray
chip; reaction on inbox notes; `pushedAt` on held notices so the launch window counts from the push; a
snooze-one-item action; richer toasts with an inline reply for chat.

---

## 12. Changes (after review against PLATFORM.md section 16)

For an engineer who has already started. The public API keeps its names and shapes.

1. **Storage**: `meta-notify.inbox` → `core.inbox` + `meta-notify.notices`; `meta-notify.feed` → `core.activity.<month>` +
   `meta-notify.moments`. Hydration table, class to service kind, and the 10 s rule are in 4.1.
2. **Privacy wording**: self news is not private, and the service's `readAt` is on a shared document; the promise is that
   the app never shows it to the sender. A waiting item is marked read only privately.
3. **Resolve** touches the target's own item and extras; never `notify.clear`, which deletes both members' items.
4. **Retention** of bottles follows the service (7 days read, 30 unread, 100 items). `pruneDays`, `pruneHardDays` and
   `maxDocsPerMember` left the config.
5. **Time zones**: `acks.tz`; the platform's `Member` has none.
6. **Share resolver** is found through `@/core/consent`; nobody has to register one. `registerPushActive` is new.
7. **Counters** are `meta-notify.totals/raft`, not stats.
8. **Wake lines** end in a full stop (added at render when missing); `predicateOf` drops it and also accepts lines that
   open with the members' names.
9. **Mounting** is `shell.ts`; the shell's own inbox toast has to step aside (request file, section 7).
10. `WaitingTray` has `plainOverflow`, as `meta-home` asks.
