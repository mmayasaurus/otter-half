# meta-push — Tide Signal

Web push transport and permission. Kind: **kit** · size **M** · priority **2** · depends on `meta-voice`,
`meta-notify`. Two halves that two engineers can build at the same time:

- **Client half** in `src/kits/meta-push/` (plus one small file the service worker loads).
- **Worker half** in `src/kits/meta-push/server/` (never in the app bundle; plain TypeScript, no `@/` paths). The
  Worker mounts it with the few lines of 11.2. Where this spec names a file as `server/x.ts`, it means that folder.

Read with `docs/BRIEF.md`, `docs/specs/meta/_overview.md` (D8, D12, sections 5, 6.5, 7.7, 8.3, 13),
`docs/specs/meta/meta-notify.md` (4.4, 4.6, 4.7, 4.10) and `docs/research/meta--pwa-capabilities.md` (sections 3
to 5). This spec only **adds** to the signatures in overview 6.5; every addition is marked "(added)".

Three things this spec settles, because the inputs disagreed:

| Topic | Decision |
|---|---|
| "Tide report" for the morning bundle | The weekly recap owns the name **Tide Report** (overview section 10). The bundle of held bottles is called **the morning tide** in all copy and code. |
| Touch budget "per sender" versus the recipient's counters | A Raft has two members, so every partner-class push to a member has one possible sender. The count lives with the recipient and resets on the **recipient's** DayKey, exactly as `RecipientState.sentToday` in `meta-notify` expects. |
| What "ashore" does to push | As `meta-rhythm` 4.8 states: for an ashore recipient, class `app` is inbox-only (no daily bottle push, no farewell). Classes `partner` and `turn` are untouched; a member who wants silence uses quiet tide. |

---

## 1. Summary and fantasy

Tide Signal is the lighthouse lamp of the Raft: when your partner leaves you something and you are not in the
app, a small, honest system notification carries it to your lock screen, and nothing else ever rings. It asks
permission once, in the app's own voice, at a moment when the value is obvious, and it says in plain numbers how
little it will send.

It matters for two because the only thing worth interrupting someone for is the other person. The transport is
built so that it cannot nag: budgets are enforced on the server, a present partner is never pushed, quiet hours
turn a night of bottles into one morning tide, and with push off the app is still complete (overview D8).

---

## 2. Modes and two-player model

**Model: delivery between two phones.** No turns, no live session, no shared documents of its own.

| Thing | Mechanism | Who writes | Who reads |
|---|---|---|---|
| Push subscription | D1 row, one per device | that device, through the Worker REST API | the Worker only. Never the partner. |
| Budgets, held bottles, digest state | Raft Durable Object storage | the Durable Object | the Durable Object, and the member's own diagnostics |
| Foreground signal | WebSocket message `fg`, not fanned out | each phone | the Durable Object only. Never the partner. |
| Offer history, opt-out, endpoint mark | device prefs (`@/core/prefs`) | this phone | this phone |
| Notice, prefs, acks, away | `meta-notify` and `meta-rhythm` documents | their owners | this kit reads them inside the Durable Object |

Nothing about a member's push state is ever stored where the partner's phone can read it. The sender's
`DeliveryStamp` behaves the same whether a push went out, was held, or does not exist.

### 2.1 What each partner sees

Sam does something that sends Alex a bottle (`notify.send`, see `meta-notify`).

| Alex's situation | Alex's phone | Sam's phone |
|---|---|---|
| In the app, foreground | Otter toast from `meta-notify`. **No push.** | Stamp reaches `on-their-device`. |
| App closed, push on, daytime | One system notification within about 5 seconds. Tap opens the app on that bottle. Icon badge shows how many things from Sam need a tap. | Stamp rests at `on-raft` until Alex's phone syncs. Nothing says a push went out. |
| App closed, push on, 23:10 local | Nothing tonight. At 08:00 one notification: the bottle itself if it is the only one, otherwise "The morning tide left 3 bottles". | Same as above. Sam is not told about quiet hours. |
| App closed, quiet tide on | Nothing until the quiet tide ends, then one bundle (or the morning tide if that falls at night). | Same. |
| Third "your move" of the last three hours | Held and bundled: at most one turn push per 3 hours, 3 a day. | Same. |
| App closed, push off, denied, or not installed | Nothing rings. Everything is in Bottle Post and the Waiting tray on next open. | Same. |
| Phone offline for days | The push service keeps a notification for its TTL (4 to 24 hours), then drops it. The inbox has everything. | Same. |
| Alex is ashore | Partner and turn pushes as usual. No daily bottle. | Same. |

### 2.2 Never blocked

Push is an optional layer. Every function in this kit is safe to call on a phone that cannot do push, and the
Worker half does nothing when VAPID keys are not configured. No screen waits on a permission answer.

---

## 3. Public API

**Store of record** (PLATFORM.md section 16): a bottle is `core.inbox/{id}` joined with `meta-notify.notices/{id}`,
the extra written by `meta-notify`. Below, "notice" always means that joined record (4.10, `toNotice`).

### 3.1 Client: types

```ts
// src/kits/meta-push/types.ts
export type PushState =
  | 'unsupported'    // this browser cannot do push, or the server has no VAPID keys
  | 'needs-install'  // a phone browser tab: push starts once the app is on the Home Screen
  | 'not-asked'      // can ask; also the state after "Turn off on this phone"
  | 'denied'         // the system permission says no
  | 'subscribed'     // permission granted, subscription exists and the server knows it
  | 'lapsed';        // permission granted, but the subscription is gone or not registered yet

export type PushMoment = 'first-turn' | 'paired' | 'settings';
export type PushPlatform = 'ios' | 'android' | 'desktop';                      // (added)

export interface PushEnv {                                                       // (added) input of the pure state function
  platform: PushPlatform;
  standalone: boolean;
  hasServiceWorker: boolean; hasPushManager: boolean; hasNotification: boolean;
  serverReady: boolean;                 // GET /api/push/key answered with a key (now or cached)
  permission: 'default' | 'granted' | 'denied';
  optedOut: boolean;                    // device pref push.optOut
  hasSubscription: boolean;             // pushManager.getSubscription() is not null
  registered: boolean;                  // device pref push.endpointHash matches the live endpoint
}
export interface OfferState { count: number; lastAt: number | null }            // (added) device pref push.offers
```

### 3.2 Client: functions and hooks

```ts
// src/kits/meta-push/index.ts
export function usePush(): {
  state: PushState;
  ask(): Promise<PushState>;            // must be called inside a tap handler
  disable(): Promise<void>;             // this phone only
  healthCheck(): Promise<void>;         // re-derive the state and repair it when possible
};
export function pushState(): PushState;                                          // (added) sync snapshot, for slots
export function setBadge(count: number): void;                                   // no-op where unsupported
export function useBadgeCount(): number;                                         // (added) in-app dots (Android equivalent)

export function usePushOffer(): {                                                // (added)
  moment: 'first-turn' | null;          // non-null while the offer chip should be visible
  open(): void;                         // opens PushExplainerSheet for that moment
  dismiss(): void;
};

// pure, unit-tested
export function derivePushState(env: PushEnv): PushState;                        // (added)
export function shouldOffer(o: OfferState, c: {                                  // (added)
  state: PushState; moment: PushMoment; nowMs: number; path: string; hasPartner: boolean;
}): boolean;
export function systemPathFor(platform: PushPlatform): string[];                 // (added) steps for the denied card
export function parsePushData(text: string | null): ShownPush;                   // (added) never throws
export interface ShownPush { title: string; body?: string; url: string; tag?: string; badge?: number }
export const PUSH_CLIENT_CONFIG: Readonly<PushClientConfig>;                     // section 4.14
```

There is deliberately **no** function to: send a push from a feature, read whether the partner has push on, test
whether a particular bottle was pushed, or schedule a local notification.

### 3.3 Client: components

All phone-first (360 to 430 px), safe-area aware.

**`PushRuntime(): null`** (added) — mounted once through this kit's `shell.ts` (3.7 A).
Renders nothing. It runs the health check (4.4), clears the badge and shown notifications on open (4.6), sends
the foreground signal (4.8), registers `pushActive()` with `meta-notify`, listens for `push-open` messages from
the service worker (4.7), and watches for the first-turn moment (4.2).

**`PushExplainerSheet(p: { moment: PushMoment; onDone(s: PushState): void }): JSX.Element`** — a bottom sheet from
the UI kit. Rendered only as the result of a tap (a card button in onboarding, the offer chip, the settings
card). Unmounted by the caller in `onDone`.

- Art: the member's otter holding a small signal lamp (the otter avatar from `@/core/ui`; the lamp is a 40 px SVG).
- Headline by moment (section 6).
- Four budget rows, each an icon and one line, with numbers filled from `NOTIFY_CONFIG.budget` and the member's
  own quiet hours from `useNotifyPrefs()`:
  1. From {partner}: as they arrive; quick touches ring at most **2** times a day.
  2. Your turn: bundled, at most one every **3** hours and **3** a day.
  3. App news: nothing unless you pick a time for the daily bottle; then at most **1** a day and **5** a week.
  4. Quiet between **9:30 pm** and **8:00 am**; whatever lands overnight arrives as one morning tide.
- Footer line: "That is the whole list. Nothing else will ever ring."
- Buttons: primary **Turn on nudges**; secondary `LABEL.notNow`.
- States:
  - `intro` (above). The primary button is enabled only once the VAPID key is in memory (4.3).
  - `asking`: the button shows a small bobbing lamp while the system prompt is up.
  - `on`: "Nudges are on for this phone." with a lit lamp; closes itself after 1.6 s → `onDone('subscribed')`.
  - `denied`: the calm denied panel (`PushDeniedHelp`) and a `LABEL.gotIt` button → `onDone('denied')`.
  - `later` (the system prompt was dismissed without an answer): closes → `onDone('not-asked')`.
  - `almost` (permission granted but the server could not be reached): "Almost there. This phone will finish
    connecting the next time it is in range." and `LABEL.gotIt` → `onDone('lapsed')`.
  - Offline with no cached key: the primary button is disabled and a line reads "At sea. Nudges can be switched
    on once this phone is back in range."
  - Opened in a state where asking is impossible (`unsupported`, `needs-install`, `denied`, `subscribed`): shows
    the matching one-line card from 6.3 and a single `LABEL.gotIt`; never a dead button.
- `LABEL.notNow`, swipe down and tapping the scrim all mean the same thing → `onDone('not-asked')`.

**`PushOfferChip(): JSX.Element | null`** (added) — mounted once through `shell.ts`, above the tab bar. Renders only
while `usePushOffer().moment` is set: a pill with the lamp glyph, the line "Want a wave when it's your move?",
a text button "Tell me more" and a close button. Stays 12 s, then slides away. "Tell me more" opens the sheet.
Never covers the bottom controls of a game: it sits above the tab bar and is suppressed while
`notify.holdToasts` is active (the shell passes that flag through `PushRuntime`'s `holdRef`; if the flag is
unavailable the chip waits until the member is on a shell route).

**`PushDeniedHelp(p?: { compact?: boolean }): JSX.Element`** (added) — "No problem. Everything still lands in
Bottle Post." followed by the numbered system path from `systemPathFor(platform)`. Used by the sheet and by the
settings card for `denied`.

### 3.4 Worker: types and functions

```ts
// server/types.ts — self-contained; a test checks the copied shapes against meta-notify's types
export interface PushPayload {                     // one format for every platform (declarative web push)
  web_push: 8030;
  notification: { title: string; body?: string; navigate: string; tag?: string; lang?: 'en' };
  app_badge?: number;
}
export interface PushSubRow {
  id: string; space_id: string; member_id: string; device_id: string;
  endpoint: string; p256dh: string; auth: string;          // base64url
  platform: 'ios' | 'android' | 'desktop'; tz: string;
  created_at: number; updated_at: number; last_ok_at: number | null;
  fail_count: number; backoff_until: number | null;
}
export type Delivery = 'toast' | 'push-now' | 'hold-until' | 'inbox-only';
export type PushReason = RouteReason | 'own-action' | 'resolved';               // (added) RouteReason from meta-notify
export type DigestGate = 'no-push' | 'present' | 'away' | 'tucked' | 'plan';    // (added)

export type PushItem =                                                           // (added) what one push is about
  | { type: 'notice'; notice: PushNotice }
  | { type: 'bundle'; why: 'turn' | 'morning' | 'quiet'; notices: PushNotice[] }
  | { type: 'digest'; bottle: PushNotice[] }
  | { type: 'farewell' };
export interface PushNotice {                      // the joined record
  id: string; from: string; to: string; cls: NoticeClass; kind: string; displayTitle: string; body?: string;
  at: number; actionable: boolean; sealed: boolean; resolvedAt?: number; readAt?: number;
}
export interface NotifyLogic {                     // meta-notify's pure functions, handed in by the mounter
  route(n, r: RecipientState, nowMs: number): { how: Delivery; at?: number; reason: RouteReason };
  digestPlan(d: DigestState, c: DigestContext): { send: 'bottle' | 'farewell' | 'none'; next: DigestState };
  dayKeyAt(ms: number, tz: string): string;
  nextTimeOfDay(ms: number, tz: string, clock: string): number;
  sealedLine(noticeId: string): string;
  defaultPrefs: NotifyPrefs;
}

// server/notice.ts — pure
export function toNotice(id: string, item: unknown, extra: unknown): PushNotice | null;   // 4.10 step 1

// server/decide.ts — pure
export function decide(logic: Pick<NotifyLogic, 'route'>, n: PushNotice, r: RecipientState, nowMs: number): { how: Delivery; at?: number; reason: PushReason };
export function decideDigest(logic: Pick<NotifyLogic, 'digestPlan'>, d: DigestState, c: {   // (added)
  pushAvailable: boolean; present: boolean; awayUntilMs: number | null; tuckedIn: boolean; nowMs: number;
  today: DayKey; week: string; bottleCount: number; prefs: NotifyPrefs; systemSentToday: number;
}): { send: 'bottle' | 'farewell' | 'none'; next: DigestState; gate: DigestGate };

// server/payload.ts — pure
export function buildPush(item: PushItem, c: {                                   // (added)
  origin: string; badge: number; discreet: boolean; partnerName: string; sealedLine(noticeId: string): string;
}): { payload: PushPayload; ttl: number; tag: string; urgency: 'low' | 'normal' | 'high' };   // tag → topicFor
export function fitPayload(p: PushPayload, step: 0 | 1 | 2 | 3 | 4): PushPayload;   // (added) section 4.12
export function topicFor(memberId: string, tag: string): Promise<string>;        // (added) 32 URL-safe chars

// server/crypto.ts — WebCrypto and fetch only
export function vapidAuthorization(endpoint: string, keys: VapidKeys, nowSec: number): Promise<string>;   // (added)
export function encryptPayload(plaintext: Uint8Array, sub: { p256dh: string; auth: string },
  test?: { salt: Uint8Array; localKeyPair: CryptoKeyPair }): Promise<Uint8Array>;                         // (added)
export function sendPushDetailed(sub: PushSubRow, payload: PushPayload, o: SendOpts, keys: VapidKeys, /* ... */):
  Promise<{ status: number; retryAfterMs: number | null }>;

// server/dispatch.ts
export interface PushHost {                        // (added) implemented by RaftRoom, faked in tests
  spaceId: string;
  now(): number;
  members(): { id: string; name: string }[];
  getDoc(coll: string, id: string): unknown;       // data, private documents included; null when missing or deleted
  listDocs(coll: string): { id: string; data: unknown }[];
  isForeground(memberId: string): boolean;         // section 4.8
  store: PushStore;                                // Durable Object SQLite tables, section 5.2
  subs: SubStore;                                  // D1 access, section 5.1
  send: ((sub: PushSubRow, payload: PushPayload, o: SendOpts) => Promise<SendResult>) | null;   // null without VAPID keys
  requestAlarm(atMs: number): void;                // RaftRoom keeps the earliest of all requested times
  newId(): string;
  origin: string;                                  // env.APP_ORIGIN
}
export class PushDispatcher {                      // (added)
  constructor(host: PushHost, logic: NotifyLogic);
  onDocChange(coll: string, id: string, doc: unknown | null): void;   // after every committed write
  onForeground(memberId: string, on: boolean): void;
  onAlarm(): Promise<void>;
  nextAlarmAt(): number | null;
  onSubscriptionsChanged(memberId: string): Promise<void>;   // after every PUT and DELETE /api/push/sub
  onMemberGone(memberId: string): Promise<void>;   // member removed or Raft deleted
  recent(memberId: string): PushSignal[];          // GET /api/push/debug
}
export const PUSH_CONFIG: Readonly<PushConfig>;    // section 4.14
```

`decide` is `route` from `src/kits/meta-notify/logic/routing.ts` with two rows in front of it (4.9). This
folder never imports `meta-notify`: the Worker file that builds the dispatcher passes a `NotifyLogic` made of
`route`, `digestPlan` (`logic/routing.ts`), `dayKeyAt`, `nextTimeOfDay` (`logic/time.ts`), `sealedLine`
(`logic/notice.ts`) and the default prefs (`config.ts`). There is never a second copy of the routing table.
`logic/notice.ts` imports `@/core/copy`, so the Worker build needs that alias (11.2).

### 3.5 Worker: REST routes (mounted at `/api/push`)

| Route | Auth | Request | Answer |
|---|---|---|---|
| `GET /api/push/key` | none | | `200 { key }` (base64url, 65 bytes decoded), `Cache-Control: max-age=86400`; `503 { error: 'push-not-configured' }` when a VAPID variable is missing |
| `PUT /api/push/sub` | device token | `{ endpoint, keys: { p256dh, auth }, platform, tz }` | `200 { ok: true }`; `400 { error }` on a failed check (5.1) |
| `DELETE /api/push/sub` | device token | | `204`; deletes this device's row; idempotent |
| `GET /api/push/debug` | device token | | `200 { rows }`: my last 40 decisions (5.2 `push_log`), no titles or bodies |

### 3.6 Service-worker file

`src/kits/meta-push/public/push-sw.js` (plain JavaScript, about 70 lines). The shell owner copies it to
`public/push-sw.js` and loads it from `public/sw.js` with `importScripts('/push-sw.js')`. It adds the `push` and `notificationclick` listeners of
4.7. Its parsing function is a hand copy of `parsePushData`; a test loads the file into a fake worker scope and
checks both give the same result for the same inputs.

### 3.7 Usage examples

```tsx
// A. shell.ts (this kit's own file; the shell finds it by itself)
export default defineShell({ id: 'meta-push', blocks: { 'app.overlay': [
  { id: 'runtime', order: 90, load: () => import('./ui/PushRuntime') },
  { id: 'offer', order: 91, load: () => import('./ui/PushOfferChip') },
] } });
// meta-onboarding and meta-settings import `pushState`, `usePush` and `PushExplainerSheet` from '@/kits/meta-push'.

// B. meta-settings: the push card.
const { state, disable, healthCheck } = usePush();
const [explain, setExplain] = useState(false);
// 'not-asked'  → <Button onClick={() => setExplain(true)}>Turn on</Button>
// 'subscribed' → <Button onClick={disable}>Turn off on this phone</Button>
// 'denied'     → <PushDeniedHelp compact /> <Button onClick={healthCheck}>I've changed it</Button>
// 'lapsed'     → useEffect(() => { void healthCheck(); }, []);
{explain && <PushExplainerSheet moment="settings" onDone={() => setExplain(false)} />}

// C. Tab bar dot (the Android stand-in for the icon badge).
const n = useBadgeCount();
<TabButton label="Float" dot={n > 0} />

// D. Durable Object wiring (data owner).
this.push = new PushDispatcher(hostFor(this), notifyLogic);
// after a batch commits:        for (const d of changed) this.push.onDocChange(d.coll, d.id, d.deleted ? null : d.data);
// on { t: 'fg', on } or close:  this.push.onForeground(memberId, on);
// in alarm():                   await this.push.onAlarm();  then re-arm with this.push.nextAlarmAt()
// features do nothing: notify.send() is the only call they ever make.
```

---

## 4. Rules and mechanics

Times are server ms (`now()` on the phone, `host.now()` in the Durable Object). "Local" means the recipient's
IANA zone. A DayKey is the member-local date with a 04:00 rollover (`dayKeyAt` from `meta-notify`).

### 4.1 Push state (client, pure)

`derivePushState(env)`; first matching row wins.

| # | Condition | State |
|---|---|---|
| 1 | `platform` is `ios` or `android` and `standalone` is false | `needs-install` |
| 2 | any of `hasServiceWorker`, `hasPushManager`, `hasNotification` is false, or `serverReady` is false | `unsupported` |
| 3 | `permission === 'denied'` | `denied` |
| 4 | `permission === 'default'` | `not-asked` |
| 5 | `optedOut` | `not-asked` |
| 6 | `hasSubscription && registered` | `subscribed` |
| 7 | otherwise | `lapsed` |

- `platform`: `ios` when the user agent matches `iPhone|iPad|iPod`, or `navigator.platform === 'MacIntel'` with
  `navigator.maxTouchPoints > 1`; `android` when it matches `Android`; otherwise `desktop` (a development
  browser may subscribe in a tab).
- `standalone`: `matchMedia('(display-mode: standalone)').matches || navigator.standalone === true`.
- Row 1 applies to Android too, although Chrome can push to a tab: an installed app keeps its subscription, opens
  notifications in the app, and matches what onboarding tells people.
- The state is recomputed on boot, on every return to the foreground, after `ask` / `disable` / `healthCheck`,
  and when `navigator.permissions.query({ name: 'notifications' })` fires `change` (where supported).
- The state lives in a small external store so `usePush()` and `pushState()` always agree.

### 4.2 Offers (client)

The system prompt is only ever reached through `PushExplainerSheet`, and the sheet only ever opens from a tap.
There are three surfaces:

| Surface | Owner | Moment | Counts as an offer |
|---|---|---|---|
| Card on the invite screen, "Choose your nudges" button in the games crate | `meta-onboarding` | `paired`, `first-turn` | yes, when the sheet opens |
| `PushOfferChip` | this kit | `first-turn` | yes, when the chip appears |
| Settings card | `meta-settings` | `settings` | never; always available |

`shouldOffer(o, c)`:

1. `c.moment === 'settings'` → true.
2. `c.state !== 'not-asked'` → false. (So nothing is offered when not installed, denied or already on.)
3. device pref `push.optOut` is true → false. (They switched it off on purpose; settings is the way back.)
4. `o.count >= 3` → false.
5. `o.lastAt !== null && c.nowMs - o.lastAt < gaps[o.count]` → false, with `gaps = [0, 7 days, 30 days]`.
6. `c.path` starts with `/welcome`, `/join` or `/install` → false.
7. `c.moment === 'first-turn' && !c.hasPartner` → false.
8. otherwise true.

Recording: `push.offers = { count: count + 1, lastAt: now }` when a counted surface appears. A chip that leads to
the sheet is one offer, not two (the sheet does not count when opened from the chip).

**First-turn trigger** (in `PushRuntime`): subscribe to `core.inbox`. When an item appears with
`from === me`, `to === partner`, `kind === 'turn'` and `at` later than this session's start, and no chip has been
shown in this session, evaluate `shouldOffer` with moment `first-turn`. If true, set the offer after a **1.5 s**
delay (the move animation finishes first). That is the "value is obvious" moment: I just handed over a turn and
would like to know when it comes back. After the three offers are used up, only settings can open the sheet.

"Not now" is a real not-now: it changes nothing except the offer count, shows no follow-up, and the next offer
obeys the gaps. Nothing is rewarded for saying yes and nothing is withheld for saying no.

### 4.3 `ask()` (client)

Preconditions handled before the tap: `PushExplainerSheet` fetches `GET /api/push/key` on mount (or reads the
device pref `push.key`), and awaits `navigator.serviceWorker.ready`. The primary button stays disabled until
both are in memory, so the tap handler has nothing to wait for.

Inside the tap handler, in this order:

1. If `state` is `unsupported`, `needs-install` or `denied` → return it unchanged.
2. `const perm = await Notification.requestPermission()` — **the first await in the handler**; no network call,
   import or timer comes before it (iOS drops the user activation otherwise). If permission is already
   `granted` this resolves at once without a prompt.
3. `perm === 'denied'` → state `denied`. `perm === 'default'` → state `not-asked` (the lighter Chrome prompt can
   time out). Return.
4. `sub = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes })`
   where `keyBytes` is the 65-byte `Uint8Array` decoded from the base64url key. On a thrown error: state
   `lapsed`, return.
5. Set `push.optOut = false`. `PUT /api/push/sub` with `sub.toJSON()` fields, `platform` and
   `Intl.DateTimeFormat().resolvedOptions().timeZone`.
6. On `200`: `push.endpointHash = fnv1a(endpoint)`, `push.registeredAt = now` → state `subscribed`. On a network
   error or 5xx: state `lapsed` (the health check finishes the job). On `400`: unsubscribe locally, state
   `lapsed`, `console.warn`.

`ask()` called outside a tap still follows the steps; on iOS step 2 then resolves `default` and nothing breaks.

### 4.4 Health check (client)

Runs on boot once the session is `ready`, on every return to the foreground after at least **30 minutes**
hidden, on the `online` event while the state is `lapsed`, and whenever `usePush().healthCheck()` is called.
Never shows UI, never prompts.

1. Fetch the key if the cached one is older than 24 hours (failure keeps the cache; `503` sets
   `serverReady = false` for this session).
2. Read `Notification.permission`, `getSubscription()`, the prefs; derive the state.
3. `denied`, `not-asked`, `unsupported`, `needs-install` → if the prefs still hold an `endpointHash`, send
   `DELETE /api/push/sub` (best effort) and clear `endpointHash`. Stop.
4. Permission granted, not opted out, **no subscription** (iOS dropped it; there is no change event) →
   `subscribe` again (no gesture is needed once permission is granted), then register as in 4.3 steps 5 and 6.
5. Subscription exists but its `options.applicationServerKey` differs from the current key (key rotation) →
   `unsubscribe()`, then step 4.
6. Subscription exists and (`endpointHash` differs, or `registeredAt` is older than **7 days**, or the stored
   `push.tz` differs from the current zone) → `PUT /api/push/sub` again. The PUT is an upsert, so this also
   repairs a row the server deleted after a `404` / `410`.
7. Set the state from the result. A failure leaves `lapsed`; the next run tries again. No retry loop.

### 4.5 `disable()` (client)

`push.optOut = true`; `getSubscription()?.unsubscribe()`; `DELETE /api/push/sub` (best effort; if offline the row
dies on the push service's next `404` / `410`); clear `endpointHash`; `setBadge(0)`; state `not-asked`. Turning it
back on from settings goes through the sheet; because the system permission is still granted there is no system
prompt, only the tap.

Sign-out and "remove this device" call `disable()` first (request to the shell), and the Worker also deletes
subscription rows whenever a device token is deleted (request to the data owner).

### 4.6 Badge and in-app dots

- **The number** is the count of bottles that need a tap and came from the partner: notices with `to === me`,
  `from !== me`, `actionable === true`, no `resolvedAt`. Nothing else is ever counted: no chores, goals, news,
  Tide Chart or unread totals.
- **Server sets it.** Every push carries `app_badge` with that count for the recipient at send time (capped at
  99; `0` is sent as `0`, which clears the badge).
- **Opening clears it.** On boot and on every return to the foreground `PushRuntime` calls `setBadge(0)` and
  closes every displayed notification (`registration.getNotifications()` then `close()`; best effort). The app
  does **not** raise the badge again when it goes to the background: the badge means "something arrived since
  you last looked", never a standing debt.
- `setBadge(n)`: when `navigator.setAppBadge` exists, `n > 0` → `setAppBadge(Math.min(n, 99))`, otherwise
  `clearAppBadge()`; every call is wrapped in `try` and a rejected promise is swallowed. No-op elsewhere.
- **Android equivalent.** `useBadgeCount()` returns the same count live from `useInbox().waiting`. The shell
  shows it as a dot on the Float tab; `InboxBell` already shows the number. These dots exist on iOS too.
- A badge can be stale when something is resolved while the app is closed (the match ended on the other phone).
  It corrects itself on the next push or the next open. No silent push is ever sent to fix it.

### 4.7 Service-worker handlers (`public/push-sw.js`)

`push`:

1. `text = event.data ? event.data.text() : null` inside `try`.
2. `msg = parsePushData(text)`:
   - valid when the JSON parses, `web_push === 8030`, `notification.title` is a non-empty string and
     `notification.navigate` is a same-origin URL;
   - `title` is cut to 80 code points, `body` to 160;
   - `badge` is read from top-level `app_badge`, else from `notification.app_badge` (placement differs between
     sources; reading both is harmless);
   - anything else → the fallback `{ title: 'A bottle washed up', url: origin + '/inbox' }`.
3. `event.waitUntil(showNotification(msg.title, { body, tag, renotify: Boolean(tag), data: { url }, icon:
   '/icons/icon-192.png', badge: '/icons/badge-96.png', lang: 'en' }))`. **Always**, with no condition in front
   of it and the fallback inside a `catch`. A push that shows nothing costs the subscription on iOS.
4. After that, when `msg.badge` is a number and `navigator.setAppBadge` exists in the worker scope, set or clear
   the badge (errors ignored).

On iOS 18.4 and later the system shows the declarative payload itself and this handler does not run; on every
other browser the same JSON arrives here.

`notificationclick`:

1. `event.notification.close()`; `url = event.notification.data?.url ?? origin + '/'`.
2. `clients.matchAll({ type: 'window', includeUncontrolled: true })`. If a window exists: `focus()` it, then
   `postMessage({ type: 'push-open', url })`. Otherwise `clients.openWindow(url)`.
3. Wrapped in `event.waitUntil`. No notification actions in v1.

Page side: `PushRuntime` listens for `push-open`, takes `pathname + search` of the URL and calls the platform
navigation with it. For the usual target `/?n={id}` this hands over to `meta-notify`'s launch routing (4.7 rule
1). If that runtime only reads `?n=` at boot and on resume, the fallback here is: look the notice up in the
`core.inbox` cache and navigate to its `link`; unknown id → `/inbox`.

If the tap only manages to open the app at its root (a known iOS behaviour for classic push), `meta-notify`'s
60 second launch rule still routes a fresh bottle, and an older one is the first chip in the Waiting tray.

### 4.8 Foreground presence (client and Durable Object)

Routing needs "is this member looking at the app right now", which is stricter than "has a socket".

- Client → server WebSocket message `{ t: 'fg', on: boolean }`, through `setForeground(on)` of `@/core/sdk` (11.2;
  not exported yet, and until it is the client reports `unsupported`). Sent when the socket opens (current visibility),
  on `visibilitychange`, with `on: false` on `pagehide`, and again with `on: true` every **20 s** while visible
  (the heartbeat). It is **not** fanned out to the partner and is not part of published presence.
- The Durable Object keeps, per socket, `fg` and `fgAt`. `isForeground(member)` is true when at least one of the
  member's sockets has `fg === true` and `now - fgAt <= 45 s`. A closed socket counts as `fg: false`. The 45 s
  limit exists because a suspended iOS socket does not close cleanly.
- `onForeground(member, true)`: store `last_fg_at = now`; delete that member's rows from `push_held` (they are
  looking at the tray now); set `unopenedRun = 0` and `farewellSent = false` in their digest state. Pending rows
  stay and are decided normally.
- **Confirmation.** A `present` verdict is trusted only with proof: the recipient's `meta-notify.acks/{to}`
  document has `got[notice.id] === notice.at`. Without proof after the wait in 4.10 step 4, the member is
  treated as absent for that notice. This closes the gap where a socket looks alive but the phone is asleep.

### 4.9 `decide` (Worker, pure)

First matching row wins. Rows 3 to 15 are `meta-notify`'s `route` table, unchanged and called, not copied.

| # | Condition | Result | Reason |
|---|---|---|---|
| 1 | `n.from === n.to` | `inbox-only` | `own-action` |
| 2 | `n.resolvedAt` is set | `inbox-only` | `resolved` |
| 3 | `r.present` | `toast` | `present` |
| 4 | `!r.pushAvailable` | `inbox-only` | `no-push` |
| 5 | `r.prefs.classes[n.cls] === false`, or a `muted` group that `n.moduleId` starts with holds `n.cls` | `inbox-only` | `class-off` |
| 6 | `n.cls === 'app'` | `inbox-only` | `bottle` |
| 7 | `n.kind` in `lowKeyKinds` | `inbox-only` | `low-key` |
| 8 | `r.prefs.quietUntil > now` | `hold-until`, `at = quietUntil` | `quiet-tide` |
| 9 | quiet hours on and now is inside them | `hold-until`, `at` = next local `end` | `quiet-hours` |
| 10 | partner class, `kind` starts with `touch.`, `sentToday.touch >= 2` | `inbox-only` | `touch-budget` |
| 11 | partner class | `push-now` | `ok` |
| 12 | turn class, `sentToday.turn >= 3` | `inbox-only` | `turn-budget` |
| 13 | turn class, `sentToday.system >= 4` | `inbox-only` | `system-budget` |
| 14 | turn class, `lastTurnPushAt` set and `now - lastTurnPushAt < 3 h` | `hold-until`, `at = lastTurnPushAt + 3 h` | `bundle` |
| 15 | turn class | `push-now` | `ok` |

Consequences worth stating: a member is never pushed about their own action (row 1, which also covers app news a
phone writes to itself); class `app` never leaves this table as a push (it rides the daily bottle, 4.11); chat,
notes and gifts wait for quiet hours and quiet tide, and have one ceiling (a decision of the lead, for features that
send in a loop): after 20 different bottles from the partner within an hour (`PUSH_CONFIG.partnerLimit`), the next ones
only go to the inbox (`hour-limit`). A bottle that is sent again counts once.

**Building `RecipientState`** for member `M` at time `now`:

| Field | Source |
|---|---|
| `present` | `host.isForeground(M)` (overridden to false by the confirmation rule in 4.10) |
| `pushAvailable` | at least one D1 row for `M` with `backoff_until` null or `<= now` |
| `tz` | the `tz` of `M`'s most recently updated row; else the member record's zone; else `'UTC'` |
| `prefs` | `M`'s own private document, laid over the defaults (classes true / true / false, `digestTime` null, quiet hours on 21:30 to 08:00, `quietUntil` null, `discreet` false). `discreet` also reads the alias `discreetPreviews`. Own are the documents `meta-notify.prefs/{M}` and `/{M}.{random}` that `M` can read and nobody else aboard can; the newest `updatedAt` speaks. Anything the partner wrote there is ignored. |
| `sentToday` | the `push_member` row when its `day === dayKeyAt(now, tz)`, else zeros |
| `lastTurnPushAt` | the `push_member` row |

### 4.10 The notice pipeline (Durable Object)

1. **Intake.** `onDocChange` for `core.inbox` and for `meta-notify.notices` (same id; either may land first):
   - Join both documents with `toNotice`. The extra speaks only for the send it was written with: `v === 1`, same
     `to`, same `key`, and the item's `at` at most `extraToleranceMs` (10 s) later than the extra's (an `adopted`
     extra needs the same `at`). When it does not fit, or there is none (the match kit writes straight through the
     core service), class and kind come from the item: `turn` → class turn, `core.turn`, actionable · `nudge` →
     partner, `touch.nudge` (so it uses the touch budget) · `gift` → partner, `gift.core`, sealed, actionable
     until read · `info` → partner, `core.info`. `from === to` → class app, whatever the kind except `turn`.
   - The title and body are always the core item's. For a sealed bottle the core item already carries the sealed
     line, so what is inside is never read here.
   - Item deleted, `resolvedAt` or `readAt` set → delete `id` from `push_pending` and `push_held`. (A push already
     on a lock screen cannot be recalled; tapping it lands on a resolved bottle, which is harmless.)
   - `to === from`, or older than 7 days (`maxIntakeAgeMs`: a long-offline phone flushing its outbox) → ignore.
   - `at` not later than `push_seen[id]` → ignore: a read mark or the extra landing second is not a new send.
   - otherwise store `push_seen[id] = at`, upsert `push_pending { notice_id: id, member_id: to, due_at: now + 2500,
     stage: 0 }` and request an alarm. A repeat write inside the window keeps the earlier `due_at`, so a burst of
     writes to one collapsed notice becomes one decision.
   - `onDocChange('meta-notify.prefs', M or M.{random}, doc)` → recompute `next_digest_at` for `M` (4.11).
   - Other collections are ignored.
2. **Alarm.** `onAlarm()` handles, in this order: retries that are due (4.13), pending rows that are due, held
   rows that are due (grouped by member), digest slots that are due. Then `requestAlarm(nextAlarmAt())`.
3. **Decide a pending row.** Load the current notice. Missing or resolved → drop the row. Build the state and
   call `decide`.
4. **`toast`.** If `acks/{to}.got[id] === notice.at` → done (`present`). Otherwise, at `stage 0`, set
   `stage = 1`, `due_at = now + 12000` and wait once more. At `stage 1` with still no proof, call `decide`
   again with `present = false` and continue with that result.
5. **`inbox-only`.** Drop the row. Log the reason.
6. **`hold-until`.** Move the row to `push_held { notice_id, member_id, release_at: at, reason, held_at: now }`
   (keeping an earlier `held_at` if the notice was already held). Request an alarm.
7. **`push-now`.** Send one push for `{ type: 'notice', notice }` (4.12, 4.13), then count it (below).
8. **Release held rows.** For one member, take every held row with `release_at <= now`. Drop rows whose notice
   is missing or resolved, and rows with `now - held_at > 36 h`. If the member is in the foreground now, drop
   them all. Otherwise run `decide` for each against one snapshot of the state: `hold-until` → update the row
   (new `release_at`, new `reason`); `inbox-only` → drop; `push-now` → add to the batch. Then:
   - batch of 0 → nothing;
   - batch of 1 → send it as a plain notice push;
   - batch of 2 or more → one push `{ type: 'bundle', why, notices }`, where `why` is `'morning'` if any row's
     reason was `quiet-hours`, else `'quiet'` if any was `quiet-tide`, else `'turn'`.

**Counting** (only when at least one device answered 2xx):

| The push contained | Counters |
|---|---|
| a `touch.*` notice | `touch += 1` |
| at least one turn notice | `turn += 1`, `system += 1`, `last_turn_push_at = now` |
| a daily bottle or the farewell | `system += 1`, plus the digest state from `digestPlan` |
| chat, notes, gifts, other partner notices | nothing |

A bundle counts once per line of the table, however many notices it carries. Counters belong to the recipient's
DayKey; when the stored `day` differs from today's the row is reset to zeros before use.

### 4.11 The daily bottle and the farewell (Durable Object)

- `next_digest_at` for a member = `nextTimeOfDay(now, tz, prefs.digestTime)`, or null when `digestTime` is null
  or `classes.app` is false. Recomputed on a prefs write, after each slot, and when a subscription registers.
- At a slot, build the inputs and call `decideDigest`. Gates in order: no usable subscription → `none`
  (`no-push`); member in the foreground → `none` (`present`; `meta-notify` shows its own in-app toast); away
  document `untilMs > now` → `none` (`away`); tucked in for their current DayKey
  (`meta-rhythm.days/{today}.tucked[M] === true`) → `none` (`tucked`; the news keeps for tomorrow); otherwise
  `digestPlan(d, ctx)` from `meta-notify` decides (`plan`). The four gated cases leave `DigestState` unchanged.
- `bottleCount` and the bottle list: the member's class `app` notices that are unresolved and unread, have `at` later
  than both `bottleCorkedAt` and `seenThrough`, are at most 7 days old, and are not marked read or hidden in the
  member's private `meta-notify.state` document (same rule as `meta-notify` 4.9, computed from the same documents).
- `lastForegroundDay` given to `digestPlan` is the later of `dayKeyAt(last_fg_at, tz)` and the state document's
  `lastForegroundDay`.
- `send === 'bottle'` → one push `{ type: 'digest', bottle }`. `send === 'farewell'` → one push
  `{ type: 'farewell' }`. Either way store `next` as the new digest state.
- A digest time inside quiet hours is honoured (the member chose it). Quiet tide suppresses it (inside
  `digestPlan`). The back-off (alternate days after three unopened bottles; one farewell after seven quiet days,
  then silence until the member returns) is `digestPlan`'s and is not re-implemented here.
- Headline kinds: `report.ready` and `recap.first-season` (`meta-recap`) and `raftday.today` (`meta-seasons`). When a
  bottle of two or more holds one, unsealed, for a member who is not discreet, the newest such title is the push
  title and the rest are counted in the body (6.1). It is still the one push of the day.

### 4.12 What a push says (`buildPush`, pure)

`sealed(n) = n.sealed || discreet`. The sealed line is `pick(SEALED_LINES, n.id)` using the same `pick` and the
same list as `meta-notify`, so a toast and a lock screen always agree.

| Item | Title | Body | `navigate` | `tag` | TTL | Urgency |
|---|---|---|---|---|---|---|
| notice, not sealed | `displayTitle` (title, or `titleMany` filled when `count > 1`) | `body`, if any | `{origin}/?n={id}` | `n.id` | partner 24 h, turn 12 h | partner `high` (`touch.*` `normal`), turn `normal` |
| notice, sealed | the sealed line | none | `{origin}/?n={id}` | `n.id` | as above | as above |
| bundle `turn` | "{n} things are ready on the Raft" | "Moves and reveals, whenever suits." | `{origin}/inbox` | `oh.turns` | 6 h | `normal` |
| bundle `morning` | "The morning tide left {n} bottles" | see 6.1; none when `discreet` | `{origin}/inbox` | `oh.morning` | 6 h | `normal` |
| bundle `quiet` | "{n} bottles washed up in the quiet" | as morning | `{origin}/inbox` | `oh.quiet` | 6 h | `normal` |
| digest, one line | "A bottle from the Cove" | that notice's title; none when sealed or `discreet` | `{origin}/inbox` | `oh.bottle` | 4 h | `low` |
| digest, several | "A bottle from the Cove", or the headline title (4.11) | "{n} bits of news inside.", or "Plus {n} more ..." under a headline; none when `discreet` | `{origin}/inbox` | `oh.bottle` | 4 h | `low` |
| farewell | "The Cove is here whenever you like." | none | `{origin}/` | `oh.cove` | 24 h | `low` |

- Every payload is `{ web_push: 8030, notification: { title, body?, navigate, tag, lang: 'en' }, app_badge }`.
- `{n}` in bundle titles is the number of **notices**, not their summed counts.
- A partner's own words (`bodyIsUserText`) appear on the lock screen unless the notice is sealed or the
  recipient is discreet. That is the recipient's choice to make, in their prefs.
- `topic = base64url(SHA-256(memberId + '|' + tag)).slice(0, 32)`, sent as the `Topic` header so an undelivered
  older push with the same tag is replaced at the push service; `tag` does the same on the device.
- **Size.** Before sending, `fitPayload` is applied while the UTF-8 JSON exceeds **3000 bytes**, and once more
  for each `413` (at most two retries): step 1 cut the body to 80 code points plus "…"; step 2 drop the body;
  step 3 cut the title to 40 code points plus "…"; step 4 replace the title with "A bottle washed up" and point
  `navigate` at `{origin}/inbox`. With the notice limits in `meta-notify` (title 60, body 120) step 1 is already
  rare.

### 4.13 Sending (`sendPushDetailed`) and status handling

Transport, WebCrypto and `fetch` only:

1. **VAPID (RFC 8292).** JWT header `{ "typ": "JWT", "alg": "ES256" }`; claims `aud` = origin of the endpoint
   URL, `exp` = now + 12 h (seconds), `sub` = `env.VAPID_SUBJECT`. Signed with ECDSA P-256 / SHA-256 from the
   private JWK; WebCrypto's raw 64-byte `r || s` signature is what a JWT needs. Each part is base64url without
   padding. The header value is `vapid t=<jwt>, k=<public key>`. A JWT is cached in module memory per `aud` and
   reused until one hour before its `exp`.
2. **Encryption (RFC 8291, `aes128gcm` from RFC 8188).** Fresh ECDH P-256 key pair and 16-byte salt per message.
   `secret = ECDH(local private, subscriber p256dh)`. `ikm = HKDF(salt: auth, ikm: secret,
   info: "WebPush: info\0" || ua_public || as_public, 32)`. `cek = HKDF(salt, ikm, "Content-Encoding:
   aes128gcm\0", 16)`. `nonce = HKDF(salt, ikm, "Content-Encoding: nonce\0", 12)`. Ciphertext = AES-128-GCM
   over `plaintext || 0x02`. Body = `salt(16) || 00 00 10 00 || 41 || as_public(65) || ciphertext`.
3. **Request.** `POST endpoint` with `Authorization`, `Content-Encoding: aes128gcm`,
   `Content-Type: application/octet-stream`, `TTL`, and `Urgency` and `Topic` when given. One `fetch` per
   device, 10 s abort.

One push fans out to every usable row of the recipient (at most three). Per row:

| Status | Action |
|---|---|
| 200, 201, 202 | `last_ok_at = now`, `fail_count = 0`, clear `backoff_until`. Counts as sent. |
| 404, 410 | Delete the row. The phone re-registers on its next health check if it is still subscribed. |
| 413 | Apply the next `fitPayload` step and resend at once, at most twice; then give up on this push for this row. |
| 429 | `backoff_until = now + clamp(Retry-After, 60 s, 6 h)` (15 min when the header is missing; it may be seconds or an HTTP date). Queue one `push_retry` for this row at that time. While backing off the row is not used. |
| 5xx, network error, timeout | Queue one `push_retry` 60 s later; `fail_count += 1`. |
| 400, 401, 403 | `fail_count += 1`; `console.warn('push.rejected', status)`; no retry. Usually a bad JWT; 4.14 `maxFails` in a row deletes the row. |
| anything else | `fail_count += 1`; no retry. |

A retry is dropped when its notice is resolved or gone, when its `expires_at` (send time + TTL) has passed, or
after its second attempt. If no row answers 2xx the push is not counted and nothing else happens: the bottle is
in the inbox. Every decision appends one row to `push_log`.

### 4.14 Config

```ts
// src/kits/meta-push/config.ts
export const PUSH_CLIENT_CONFIG = {
  offers: { max: 3, gapsMs: [0, 7 * 86_400_000, 30 * 86_400_000], chipMs: 12_000, chipDelayMs: 1_500 },
  health: { minHiddenMs: 30 * 60_000, reRegisterMs: 7 * 86_400_000, keyMaxAgeMs: 86_400_000 },
  fg: { beatMs: 20_000 },
  badgeMax: 99,
  sheetAutoCloseMs: 1_600,
} as const;

// server/config.ts
export const PUSH_CONFIG = {
  settleMs: 2_500, ackWaitMs: 12_000, fgStaleMs: 45_000,
  maxHoldMs: 36 * 3_600_000, maxIntakeAgeMs: 7 * 86_400_000, extraToleranceMs: 10_000, bottleMaxAgeMs: 7 * 86_400_000,
  ttl: { partner: 86_400, turn: 43_200, bundle: 21_600, digest: 14_400, farewell: 86_400 },   // seconds
  jwt: { lifeSec: 43_200, reuseMarginSec: 3_600 },
  payload: { softMaxBytes: 3_000, maxTrimRetries: 2, bodyCut: 80, titleCut: 40 },
  retry: { serverErrorMs: 60_000, defaultBackoffMs: 900_000, minBackoffMs: 60_000, maxBackoffMs: 21_600_000, maxTries: 2 },
  maxFails: 8, maxSubsPerMember: 3, fetchTimeoutMs: 10_000, logRows: 40,
  allowedHosts: ['fcm.googleapis.com', 'updates.push.services.mozilla.com', '.push.apple.com', '.notify.windows.com'],
} as const;
```

Budgets, quiet-hour defaults and digest numbers are **not** repeated here; they are read from `NOTIFY_CONFIG`
(overview 7.7): touches 2 a day, turns one per 3 hours and 3 a day, app news 1 a day and 5 a week, system total
4 a day, quiet hours 21:30 to 08:00.

### 4.15 Edge cases

- **Two devices for one member.** Foreground on either device means no push to any. Otherwise both get the
  push; the first one opened clears its own badge; the other corrects on its next push or open.
- **Recipient opens the app during the 2.5 s settle or the 12 s wait.** The next `decide` sees `present` and an
  ack; nothing is pushed.
- **Sender offline.** The notice reaches the Durable Object when the sender's outbox flushes; the pipeline
  starts then, with the quiet-hours test applied at that moment.
- **Quiet tide ends inside quiet hours.** The release re-decides, gets `quiet-hours`, and the rows wait for the
  morning; the final bundle is a morning tide.
- **Travel.** The health check re-registers with the new zone on the next open; until then the old zone applies.
- **Daylight saving.** `nextTimeOfDay` in `meta-notify` owns the correction; this kit only stores instants.
- **Key rotation.** Changing the VAPID key pair invalidates every subscription; phones repair themselves through
  health check step 5 on next open. Avoid unless a key leaks.
- **VAPID not configured** (local development, a deploy without secrets): `GET /api/push/key` answers 503, the
  client state is `unsupported`, `PushDispatcher` drops every pending row with reason `no-push`.
- **Solo float.** No partner, so no partner or turn notices exist. The first-turn offer needs a partner. The
  daily bottle works alone once a time is chosen.
- **Member removed, re-pair, Raft deleted.** `onMemberGone` deletes that member's D1 rows and Durable Object
  rows. Deleting the Raft deletes all of them.
- **The Durable Object restarts.** All state is in storage; `nextAlarmAt()` is recomputed from the tables. A
  foreground flag lost in a restart is rebuilt by the next 20 s heartbeat; until then the ack proof prevents a
  wrong push to a present member only if the ack already landed, so worst case is one extra push.
- **Clock skew on the phone.** Irrelevant: every decision uses Durable Object time.
- **Push arrives while the app is open** (a race): the service worker still shows it; `PushRuntime` closes shown
  notifications on its next foreground event and the toast has already told the member.

---

## 5. Data model

This kit owns **no synced documents**. No compare-and-set: the Durable Object runs one event at a time, and each row
leaves its queue before it is worked on. One ephemeral message (`fg`, phone to server only).

### 5.1 D1: `push_subscriptions` (`server/push_subscriptions.sql`, copied to `worker/migrations/` under the next free number)

```sql
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id            TEXT PRIMARY KEY,
  space_id      TEXT NOT NULL,
  member_id     TEXT NOT NULL,
  device_id     TEXT NOT NULL UNIQUE,     -- the id of the device-token row that registered it
  endpoint      TEXT NOT NULL UNIQUE,
  p256dh        TEXT NOT NULL,
  auth          TEXT NOT NULL,
  platform      TEXT NOT NULL,            -- 'ios' | 'android' | 'desktop'
  tz            TEXT NOT NULL,
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL,
  last_ok_at    INTEGER,
  fail_count    INTEGER NOT NULL DEFAULT 0,
  backoff_until INTEGER
);
CREATE INDEX IF NOT EXISTS push_subscriptions_member ON push_subscriptions (space_id, member_id);
```

`PUT /api/push/sub` checks, all required, else `400`:

- `endpoint` is an `https:` URL of at most 1024 characters whose host equals, or ends with, an entry of
  `allowedHosts` (the Worker will POST to this URL, so it must be a real push service);
- `p256dh` decodes to 65 bytes starting with `0x04`; `auth` decodes to 16 bytes;
- `platform` is one of the three values; `tz` is accepted by `Intl.DateTimeFormat` (else `'UTC'` is stored).

Then: delete any other row with the same `endpoint`; upsert by `device_id` (reset `fail_count` and
`backoff_until`, set `updated_at`); if the member now has more than three rows, delete the one with the oldest
`updated_at`; tell the member's Durable Object to recompute `next_digest_at`. Rows are deleted when their device
token is deleted, when the member leaves, and when the Raft is deleted.

### 5.2 Durable Object storage (SQLite tables inside `RaftRoom`, created on first use)

```sql
CREATE TABLE IF NOT EXISTS push_pending (notice_id TEXT PRIMARY KEY, member_id TEXT NOT NULL, due_at INTEGER NOT NULL, stage INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS push_held    (notice_id TEXT PRIMARY KEY, member_id TEXT NOT NULL, release_at INTEGER NOT NULL, reason TEXT NOT NULL, held_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS push_seen    (notice_id TEXT PRIMARY KEY, at INTEGER NOT NULL);   -- one verdict per send; swept after 7 days
CREATE TABLE IF NOT EXISTS push_member  (member_id TEXT PRIMARY KEY, day TEXT, touch INTEGER NOT NULL DEFAULT 0, turn INTEGER NOT NULL DEFAULT 0,
                                         system INTEGER NOT NULL DEFAULT 0, last_turn_push_at INTEGER, last_fg_at INTEGER,
                                         digest_json TEXT, next_digest_at INTEGER, tz TEXT);
CREATE TABLE IF NOT EXISTS push_retry   (id TEXT PRIMARY KEY, push_id TEXT NOT NULL, sub_id TEXT NOT NULL, member_id TEXT NOT NULL, notice_id TEXT,
                                         kind TEXT NOT NULL, payload_json TEXT NOT NULL, opts_json TEXT NOT NULL, count_json TEXT, not_before INTEGER NOT NULL, tries INTEGER NOT NULL, expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS push_log     (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, member_id TEXT NOT NULL, kind TEXT NOT NULL,
                                         how TEXT NOT NULL, reason TEXT NOT NULL, statuses TEXT);
```

`digest_json` is a `DigestState` (type from `meta-notify`). `push_log` keeps the newest 40 rows per member and
never holds a title, a body or a link; `kind` is the notice kind or `bundle.*` / `digest` / `farewell`.
`nextAlarmAt()` = the smallest of every `due_at`, `release_at`, `not_before` and `next_digest_at`.

`PushStore` is a thin typed wrapper over these tables with an in-memory implementation for tests.

### 5.3 Documents this kit reads inside the Durable Object (never writes)

| Document | Used for |
|---|---|
| `core.inbox/{id}` | the bottle: sender, recipient, title, body, `at`, `readAt` |
| `meta-notify.notices/{id}` | class, exact kind, `actionable`, `sealed`, `resolvedAt` |
| `meta-notify.prefs/{member}` (private) | classes, digest time, quiet hours, quiet tide, discreet |
| `meta-notify.state/{member}` (private) | `bottleCorkedAt`, read marks, `lastForegroundDay` |
| `meta-notify.acks/{member}` | proof that a phone received a notice (4.8) |
| `meta-rhythm.away/{member}` | `untilMs` for the ashore gate |
| `meta-rhythm.days/{dayKey}` | `tucked[member]` for the tucked-in gate |

### 5.4 Device prefs (`@/core/prefs`, this phone only, never synced)

| Key | Shape | Meaning |
|---|---|---|
| `push.key` | `{ key: string; at: number }` | cached VAPID public key |
| `push.offers` | `OfferState` | offers shown so far |
| `push.optOut` | `boolean` | "Turn off on this phone" was used |
| `push.endpointHash` | `string` | FNV-1a of the endpoint the server knows |
| `push.registeredAt` | `number` | last successful PUT |
| `push.tz` | `string` | zone sent with the last PUT |

### 5.5 Wire and environment

- WebSocket, client → server (to be added to `ClientMsg` of `src/core/sdk/protocol.ts`): `{ t: 'fg'; on: boolean }`. Not
  echoed, not fanned out.
- Service worker → page: `{ type: 'push-open'; url: string }`.
- Worker variables: `VAPID_PUBLIC_KEY` (base64url, 65-byte uncompressed point), `VAPID_SUBJECT` (an `https:` URL
  of the app; no personal e-mail address is needed), `APP_ORIGIN`. Worker secret: `VAPID_PRIVATE_JWK`. The key pair
  comes from `server/keygen.mjs`; the private half is only ever set as a Worker secret, never written to a file in
  the repository, which is public.

---

## 6. Content needed

About 45 strings. Two files, because the lint treats them differently:

- `src/kits/meta-push/pushStrings.ts`: every line that can reach a lock screen. Keys start with `push.` so
  `lintCopy` runs in nudge mode with the stored-string rules (no "today", "tonight", "this morning"; title at
  most 36 code points, body at most 100). The Worker imports this file.
- `src/kits/meta-push/strings.ts`: sheet, chip and card copy. Keys start with `signal.` (never `push.`).

Tone: describes what is there, short, a gift and never a debt. Names the partner only in unsealed text.

### 6.1 Lock-screen lines (`pushStrings.ts`, complete list; the builder may polish wording, keeping the limits)

| Key | Line |
|---|---|
| `push.fallback.title` | "A bottle washed up" |
| `push.bundle.turn.title` | "{n} things are ready on the Raft" |
| `push.bundle.turn.body` | "Moves and reveals, whenever suits." |
| `push.morning.title` | "The morning tide left {n} bottles" |
| `push.morning.body.both` | "{n} from {partner}, {count} ready to play." |
| `push.morning.body.partner` | "All from {partner}." |
| `push.morning.body.turn` | "Moves and reveals, ready when it suits." |
| `push.quiet.title` | "{n} bottles washed up in the quiet" |
| `push.digest.title` | "A bottle from the Cove" |
| `push.digest.body.many` | "{n} bits of news inside." |
| `push.digest.body.report` | "Plus {n} more bits of news in the bottle." |
| `push.digest.body.report.one` | "Plus one more bit of news in the bottle." |
| `push.farewell.title` | "The Cove is here whenever you like." |

Sealed lines are not duplicated: `SEALED_LINES` comes from `meta-notify`. Body rule for `morning` and `quiet`
bundles: count partner-class and turn-class notices in the batch; both present → `body.both` (`{n}` partner,
`{count}` turn); only partner → `body.partner`; only turn → `body.turn`; any sealed notice in the batch, or a
discreet recipient → no body at all.

`meta-notify` section 6 suggests the digest line "Today's bottle: {n} bits of news from the Cove". It contains
"today", which the stored-string rule rejects for lock-screen keys, so this kit uses the two `push.digest.*`
lines above instead.

**Lines that must never be written** (kept as a failing fixture next to `meta-notify`'s): "{partner} is waiting
on your move" · "3 turns are overdue" · "Your morning tide is getting full" · "Come back to the Cove" · "You
have unopened bottles".

### 6.2 Explainer sheet (`strings.ts`)

| Key | Line |
|---|---|
| `signal.sheet.head.first-turn` | "Your move is on its way to {partner}. Want a wave when it's your turn again?" |
| `signal.sheet.head.paired` | "{partner} is aboard. Want to hear when they leave you something?" |
| `signal.sheet.head.settings` | "Nudges on this phone" |
| `signal.sheet.row.partner` | "From {partner}: notes, gifts and messages as they arrive. Quick touches ring at most {touch} times a day." |
| `signal.sheet.row.turn` | "Your turn: bundled. At most one every {gap} hours, {turn} a day." |
| `signal.sheet.row.app` | "App news: nothing, unless you pick a time for the daily bottle. Then at most {day} a day, {week} a week." |
| `signal.sheet.row.quiet` | "Quiet from {start} to {end}. Whatever lands overnight arrives as one morning tide." |
| `signal.sheet.row.quiet.off` | "Quiet hours are off. You can set them in the Locker." |
| `signal.sheet.foot` | "That is the whole list. Nothing else will ever ring." |
| `signal.sheet.change` | "Change any of it in the Locker, any time." |
| `signal.sheet.cta` | "Turn on nudges" |
| `signal.sheet.on` | "Nudges are on for this phone." |
| `signal.sheet.almost` | "Almost there. This phone will finish connecting the next time it is in range." |
| `signal.sheet.offline` | "At sea. Nudges can be switched on once this phone is back in range." |

The numbers `{touch}`, `{gap}`, `{turn}`, `{day}`, `{week}` are filled from `NOTIFY_CONFIG.budget`, `{start}` and
`{end}` from the member's prefs, formatted as clock times. A test renders the sheet and checks each number
against the config, so the promise can never drift from the enforcement.

### 6.3 Chip, denied help and state lines (`strings.ts`)

| Key | Line |
|---|---|
| `signal.chip.line` | "Want a wave when it's your move?" |
| `signal.chip.more` | "Tell me more" |
| `signal.denied.head` | "No problem. Everything still lands in Bottle Post." |
| `signal.denied.how` | "If you change your mind, the switch lives in this phone's settings:" |
| `signal.path.ios.1` .. `.3` | "Open Settings" · "Notifications, then Otter Half" · "Switch on Allow Notifications" |
| `signal.path.android.1` .. `.3` | "Press and hold the Otter Half icon" · "App info, then Notifications" · "Switch notifications on" |
| `signal.path.desktop.1` .. `.2` | "Click the icon beside the address" · "Set Notifications to Allow" |
| `signal.state.unsupported` | "This phone's browser can't do notifications. Everything still waits for you in Bottle Post." |
| `signal.state.needs-install` | "Notifications work once Otter Half is on your Home Screen." |
| `signal.state.subscribed` | "Nudges are already on for this phone." |

`meta-settings` owns the wording of its own state card (its section 4.8); the three `signal.state.*` lines are
for the sheet when it is opened in a state where asking is impossible.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

- **Rewards:** none. Nothing is paid for allowing notifications, for tapping one, or for opening the app from
  one (overview 13: no reward for merely showing up). The onboarding `nudges` plank is laid by "Not now" exactly
  as by "Turn on"; this kit reports only that the sheet was answered (`onDone`), never which way, to anything
  the partner can read.
- **Notices this kit sends:** none. It only transports notices written through `notify.send`, plus two
  transport-level pushes that have no inbox document of their own: the bundle and the farewell.
- **Feed moments:** none. Turning push on or off is never posted.
- **Stats:** none. The only record is the private `push_log` (40 rows, no content) shown in
  the member's own diagnostics screen.
- **Budgets enforced here** (defined in `meta-notify` config): touches 2 a day; turn pushes one per 3 hours and
  3 a day; daily bottle 1 a day and 5 a week; turn plus app pushes 4 a day; quiet hours; quiet tide; ashore;
  back-off and farewell.

---

## 8. Juice and delight

Small on purpose; a permission sheet should feel calm, not salesy.

- **The lamp.** The member's otter holds a small brass signal lamp. Idle: unlit, the otter looks at it. On
  `asking`: the lamp bobs 3 px on a 1.2 s loop. On `on`: the lamp lights (a warm radial glow scales 0.6 → 1 in
  320 ms, two soft rays turn 20 degrees), the otter blinks once, one two-note chime (the `meta-notify` toast
  chime a fifth lower: 440 Hz then 660 Hz, 90 ms each, gain 0.08) if the sound pref is on, and
  `navigator.vibrate(12)` where supported.
- **Not now.** The otter tucks the lamp under one arm and the sheet slides down. No sad pose, no second line.
- **Denied.** The otter sets the lamp down beside a corked bottle; the copy points at Bottle Post.
- **Offer chip.** Slides up 12 px with a 220 ms spring; the lamp glyph gives one slow blink at 4 s. Leaves with a
  160 ms fade. No sound, no haptic.
- **Budget rows.** Appear one after another, 60 ms apart, 140 ms fade each.
- **Tab dot.** The Float tab dot pops in at scale 0.4 → 1 (180 ms) when the count goes from 0 to 1 and fades
  out when it returns to 0.
- **Lock screen.** The system draws it; the only craft there is the copy. Sealed bottles read like a small
  mystery, never like an alert.
- Reduced motion (device pref or `prefers-reduced-motion`): every effect becomes a 150 ms fade; the lamp simply
  changes from unlit to lit.

---

## 9. Accessibility and settings

Accessibility:

- The sheet is a modal dialog: focus moves to its heading, is trapped while open, and returns to the control
  that opened it. Escape, the scrim and swipe-down equal "Not now".
- Both buttons are at least 48 px tall and equally easy to reach; "Not now" is a real button with the same
  weight of contrast (AA), not a faint link. No pre-selected or highlighted "yes" beyond the primary style.
- Budget rows are a list; each row's icon is decorative (`aria-hidden`); numbers are in the text, never only in
  an icon.
- State changes inside the sheet (`asking`, `on`, `almost`) are announced through one `aria-live="polite"`
  region.
- The offer chip is `role="status"`, never takes focus, has a 44 px close target, and pauses its 12 s timer
  while touched or focused.
- The denied path is an ordered list with real text, so screen readers and translation tools can follow it.
- Text follows the system font size; the sheet scrolls inside itself above 130% text size instead of clipping.
- Lock-screen text is plain sentences with no emoji and no all-caps, so it reads well aloud.
- The tab dot has the accessible name "{n} waiting from {partner}" (the count is said, not only shown).

Settings. This kit registers no settings section of its own; `meta-settings` shows the push state card
(`usePush()`), and `meta-notify`'s `NotifyPrefsPanel` owns classes, digest time, quiet hours, discreet and quiet
tide. What this kit adds to those screens:

| Control | Where | Behaviour |
|---|---|---|
| Turn on | settings card, state `not-asked` | opens `PushExplainerSheet` with `moment: 'settings'` |
| Turn off on this phone | settings card, state `subscribed` | `disable()`; affects this device only |
| I've changed it | settings card, state `denied` | `healthCheck()`; the card updates |
| Try again | settings card, state `lapsed` | `healthCheck()` |
| Recent signals | diagnostics (seven taps on the version) | `GET /api/push/debug`: time, kind, verdict, reason, statuses. No content. |

All of it is private to the member. The partner is never shown, and no shared document records, whether a member
has notifications on.

---

## 10. Acceptance checklist

1. `derivePushState` returns the right state for each of the seven rows of 4.1, including an Android tab
   (`needs-install`), an iOS Home Screen app without `PushManager` (`unsupported`) and granted-but-opted-out
   (`not-asked`).
2. The system permission prompt can only appear after a tap on "Turn on nudges"; a test spy shows
   `Notification.requestPermission` is the first awaited call in the handler and that
   `subscribe` is called with `userVisibleOnly: true` and a 65-byte `Uint8Array` key.
3. "Not now", scrim tap and swipe-down all resolve `onDone('not-asked')`, change no state except the offer
   count, and show nothing afterwards.
4. `shouldOffer`: at most three counted offers per device, gaps of 0, 7 and 30 days, never on `/welcome`,
   `/join`, `/install`, never when the state is not `not-asked`, never after "Turn off on this phone";
   `settings` is always allowed.
5. The first time I pass a turn to my partner in a session, with push `not-asked`, the offer chip appears once,
   about 1.5 s later, and leaves by itself after 12 s. It does not appear a second time in that session.
6. Every number on the explainer sheet equals the matching value in `NOTIFY_CONFIG.budget`, and the quiet hours
   shown are the member's own.
7. Health check: with permission granted and `getSubscription()` returning null, the next app open
   re-subscribes and registers without any UI; with a changed VAPID key it unsubscribes and re-subscribes; with
   `push.optOut` set it does neither.
8. `disable()` unsubscribes, deletes the server row, clears the badge and yields `not-asked`; turning on again
   needs one tap and no system prompt.
9. The badge is cleared on boot and on every return to the foreground and is never raised by the page; a push
   carries `app_badge` equal to the recipient's unresolved actionable notices from the partner.
10. The service-worker `push` handler calls `showNotification` exactly once for: a valid payload, an empty
    event, non-JSON text, JSON without `web_push: 8030`, and a `navigate` on another origin (the last four show
    "A bottle washed up" pointing at `/inbox`).
11. `notificationclick` focuses an existing window and posts `push-open`, or opens a window when none exists;
    the page lands on the notice's link for `/?n={id}`.
12. **Vector test:** `encryptPayload` with the fixed inputs in 11.3 produces exactly the expected body, and the
    intermediate secret, key material, content key and nonce match.
13. `vapidAuthorization` produces `vapid t=<jwt>, k=<key>`; the JWT verifies against the public key, has
    `alg: ES256`, `aud` equal to the endpoint origin, `exp` at most 24 hours ahead, and the configured `sub`.
14. **`decide` table tests:** every row of 4.9 has at least one test, including the 21 cases in 11.3 (own
    action, present, quiet hours across midnight, the touch budget, the 3-hour bundle, the daylight-saving
    night, and the precedence cases).
15. Status handling with a fake `fetch`: 201 marks the row healthy; 404 and 410 delete it; 413 resends without
    the body, then with a short title; 429 with `Retry-After: 120` sets a 120 s back-off and retries once; a 500
    retries once after 60 s; eight consecutive rejections delete the row.
16. `PUT /api/push/sub` rejects an endpoint on a host outside `allowedHosts`, a short `p256dh`, and a wrong-size
    `auth`; a fourth device for one member replaces the oldest row.
17. Dispatcher scenario on the fake host: three notices written to a member during quiet hours and one resolved
    before morning produce exactly one push at 08:00 local titled "The morning tide left 2 bottles"; a single
    remaining notice is pushed as itself.
18. A sealed notice, and any notice for a discreet recipient, is pushed with a sealed line, no body and no
    partner name; a morning tide for a discreet recipient has no body.
19. With VAPID variables missing, `GET /api/push/key` answers 503, the client state is `unsupported`, nothing
    throws, and every other feature of the app behaves as before.
20. No shared document, feed line, stat or onboarding record differs between a member with push on and the same
    member with push off.
21. **Two-phone scenario** (A on an installed Android phone, B on an installed iPhone, both paired, push on for
    both, B's quiet hours default):
    a. Both in the app: A sends a turn notice → B gets a toast, no system notification; A's stamp reaches
       `on-their-device`.
    b. B closes the app; A sends a note at 14:00 → B's lock screen shows it within about 5 s; the icon badge
       equals B's waiting count; A sees only `on-raft`.
    c. B taps the notification → the app opens on the note; the badge is gone.
    d. A makes four moves in two matches within ten minutes while B is away → B gets one turn push now and at
       most one bundle three hours later ("2 things are ready on the Raft" if both are still open).
    e. B's clock reads 23:15: A sends a chirp, a gift and a move → nothing rings; at 08:00 B gets one
       notification, "The morning tide left 3 bottles", with no body (the gift is sealed).
    f. B turns on quiet tide for an hour at noon; A sends a note → B gets it as a push when the hour ends.
    g. B switches push off on the phone → A's experience is unchanged; B finds everything in Bottle Post.
    h. B deletes the Home Screen icon and re-installs, re-joins with a boarding pass → after allowing again B is
       `subscribed`; the dead subscription row disappears after its first 410.

---

## 11. Build notes

### 11.1 Size and file breakdown

**M**, about 1,350 lines plus about 550 lines of tests. Two engineers in parallel, or one in one focused
session by building the pure units first.

Client half, `src/kits/meta-push/`:

| File | Contents | Approx. lines |
|---|---|---|
| `index.ts`, `types.ts`, `config.ts` | exports, 3.1, 4.14 | 90 |
| `strings.ts`, `pushStrings.ts` | section 6 | 90 |
| `logic/state.ts` | `derivePushState`, platform and standalone detection | 60 |
| `logic/offer.ts` | `shouldOffer`, offer bookkeeping | 45 |
| `logic/payload.ts` | `parsePushData`, base64url helpers, FNV-1a | 60 |
| `platform.ts` | the only file touching `navigator`, `Notification`, the service-worker registration, `@/core/sdk`, `@/core/prefs`; with `createFakePushPlatform()` | 130 |
| `store.ts` | state store, `ask`, `disable`, `healthCheck`, REST calls, `usePush`, `pushState`, `setBadge`, `useBadgeCount`, `usePushOffer` | 190 |
| `ui/PushRuntime.tsx` | 3.3 runtime duties | 90 |
| `ui/PushExplainerSheet.tsx`, `ui/PushOfferChip.tsx`, `ui/PushDeniedHelp.tsx`, `ui/lamp.tsx` | sheet, chip, help, art | 260 |
| `shell.ts`, `runtime.ts`, `duties.ts`, `offers.ts` | shell blocks; live stores and hooks; health, badge and foreground duties | 180 |
| `dev/demo.html`, `testing.ts` | the demo page for `play.mjs` and `shot.mjs`; fakes | 150 |
| `public/push-sw.js` | 4.7 (shell owner copies it and adds the `importScripts` line) | 70 |

Worker half, `src/kits/meta-push/server/`:

| File | Contents | Approx. lines |
|---|---|---|
| `types.ts`, `config.ts` | 3.4, 4.14 | 70 |
| `b64.ts` | base64url, concat, UTF-8 helpers | 30 |
| `crypto.ts` | `vapidAuthorization`, `encryptPayload`, `sendPushDetailed`, `retryAfterMs` | 150 |
| `decide.ts` | `decide`, `decideDigest`, building `RecipientState` | 90 |
| `payload.ts` | `buildPush`, `fitPayload`, `topicFor` | 140 |
| `store.ts` | `PushStore` over Durable Object SQLite, `SubStore` over D1, in-memory fakes | 150 |
| `dispatch.ts` | `PushDispatcher`: intake, alarm, pipeline, release, digest, counting, retries, log | 260 |
| `notice.ts` | `toNotice`, prefs over defaults, badge count, bottle list | 130 |
| `routes.ts` | the four REST answers and the subscription checks, without a web framework | 110 |
| `keygen.mjs` | prints a fresh VAPID key pair in the two formats the Worker wants | 20 |
| `push_subscriptions.sql` | 5.1 | 20 |

### 11.2 Shell, platform and neighbour wiring

The data-owner row goes into `docs/requests/meta-push--worker-endpoint.md`, which the code already points to. **Nothing
rings until that row is done:** everything on both sides is built and tested against fakes, but `worker/src` does not
mount it yet.

| To | Request |
|---|---|
| Shell owner | Copy `push-sw.js` to `public/` and add `importScripts('/push-sw.js')` to `public/sw.js`; add a 96 px monochrome `public/icons/badge-96.png`; call `disable()` before sign-out; show `useBadgeCount()` as a dot on the Float tab. (Mounting is done by `shell.ts`.) |
| Data owner (`worker/`, `src/core/sdk`) | **`@/core/sdk`:** export `request(method, path, { body?, auth? })` for `/api/push/*` and `setForeground(on)`, which sends `{ t: 'fg', on }`. **Worker:** answer the four routes with `keyAnswer`, `putSubscription`, `deleteSubscription` and `dispatcher.recent` of `server/index.ts`; after a PUT or DELETE call `onSubscriptionsChanged(member)`; apply the migration; construct `PushDispatcher(host, notifyLogic)` in `RaftRoom` and call the hooks of 3.7 D; multiplex the single Durable Object alarm: `requestAlarm` keeps the earliest time, and `alarm()` runs both the presence sweep that already uses it and `push.onAlarm()`, then sets the earlier of the two next times (today `alarm()` re-arms only while sockets are live, so a held push would never be released); accept `{ t: 'fg', on }` on the socket without fanning it out and keep `fg` / `fgAt` per socket (`isFreshForeground`); expose `getDoc` / `listDocs` inside the Durable Object including private documents; delete subscription rows with their device token, member or Raft; add `VAPID_PUBLIC_KEY`, `VAPID_SUBJECT`, `APP_ORIGIN` and the secret `VAPID_PRIVATE_JWK`; let the Worker's compiler and bundler reach `src/kits/meta-push/server/`, `src/kits/meta-push/pushStrings.ts` and `src/kits/meta-notify/{config,logic}` (its `tsconfig.json` includes only two SDK files today and has no `@/` alias). |
| `meta-notify` | Keep `logic/routing.ts`, `logic/time.ts` and `config.ts` free of DOM and SDK imports; keep the fallback kinds of `hydrate()` in step with `toNotice` (4.10); accept `pushActive()` registration from `PushRuntime`; handle `?n={id}` on any in-app location change, not only at boot and resume (one line in the runtime); swap the digest line for one without "today". |
| `meta-voice` | Keep `pick` importable without React or DOM so the Worker can call it. |
| `meta-rhythm` | Keep `untilMs` on the away document and `tucked` on the day document as specified; nothing new. |
| `meta-settings`, `meta-onboarding` | Nothing new; both already bind to `usePush()` and `PushExplainerSheet`. |

Until the data-owner hooks exist, the Worker half is fully testable through `PushHost` fakes, and the client
half works against a stub Worker that answers the four routes.

### 11.3 Pure units that need tests

**Vector test for `encryptPayload`** (inputs are the example published in RFC 8291; all values base64url):

| Input | Value |
|---|---|
| plaintext | `When I grow up, I want to be a watermelon` |
| application server private key | `yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw` |
| application server public key | `BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8` |
| subscriber public key (`p256dh`) | `BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4` |
| `auth` secret | `BTBZMqHH6r4Tts7J_aSIgg` |
| salt | `DGv6ra1nlYgDCS1FRnbzlw` |

| Expected | Value |
|---|---|
| ECDH secret | `kyrL1jIIOHEzg3sM2ZWRHDRB62YACZhhSlknJ672kSs` |
| input key material | `S4lYMb_L0FxCeq0WhDx813KgSYqU26kOyzWUdsXYyrg` |
| content key | `oIhVW04MRdy2XN9CiKLxTg` |
| nonce | `4h_95klXJ5E_qnoN` |
| body (144 bytes) | `DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN` |

The test imports the private key as a JWK (`d` from the table, `x` and `y` are bytes 1 to 32 and 33 to 64 of the
public key) and passes it with the salt through the `test` argument. Provenance, stated honestly: the expected
values above were produced while writing this spec by running the 4.13 recipe on these inputs with Node 22
WebCrypto. The RFC text could not be fetched from the writing session, so before relying on the test the builder
compares the six inputs and the body with RFC 8291 section 5 and Appendix A. A mismatch there means a typo in
this table, not a flaw in the recipe.

**`decide` cases.** Base: zone `Europe/Lisbon`, now = Wednesday 2026-12-23 14:00 local, default prefs,
`pushAvailable` true, `present` false, counters zero, `lastTurnPushAt` null, notice from the partner.

| # | Change from base | Expect |
|---|---|---|
| 1 | partner `note.new` | `push-now`, `ok` |
| 2 | `present` true | `toast`, `present` |
| 3 | `pushAvailable` false | `inbox-only`, `no-push` |
| 4 | `from === to` | `inbox-only`, `own-action` |
| 5 | `resolvedAt` set | `inbox-only`, `resolved` |
| 6 | `classes.partner` false | `inbox-only`, `class-off` |
| 7 | class `app` from the partner's phone | `inbox-only`, `bottle` |
| 8 | kind `wake.react` | `inbox-only`, `low-key` |
| 9 | `quietUntil = now + 1 h` | `hold-until` at `quietUntil`, `quiet-tide` |
| 10 | now 23:00 local | `hold-until` at the next 08:00 local, `quiet-hours` |
| 11 | now 07:59 local, then 08:00 local | `hold-until` at 08:00 the same day; then `push-now` |
| 12 | now 23:00, quiet hours off | `push-now` |
| 13 | `touch.chirp`, `touch = 2`; then `touch = 1` | `inbox-only`, `touch-budget`; then `push-now` |
| 14 | `note.new`, `touch = 2` | `push-now` (notes are not touches) |
| 15 | turn, `turn = 3` | `inbox-only`, `turn-budget` |
| 16 | turn, `system = 4` | `inbox-only`, `system-budget` |
| 17 | turn, `lastTurnPushAt = now - 2 h` | `hold-until` at `lastTurnPushAt + 3 h`, `bundle` |
| 18 | turn, `lastTurnPushAt = now - 3 h` exactly | `push-now` |
| 19 | turn, base | `push-now` |
| 20 | precedence: present + quiet tide; quiet tide + 23:00; class off + 23:00; own action + present | `toast`; `quiet-tide`; `class-off`; `own-action` |
| 21 | zone `America/New_York`, now = 2027-03-14 01:30 local (clocks jump at 02:00) | `hold-until` at 2027-03-14 12:00 UTC (08:00 local, daylight time) |

**`decideDigest` cases:** no subscription; present; away with `untilMs` in the future; tucked in; plan says
bottle; plan says farewell; each gated case returns `next` identical to the input.

**Other pure units:** `derivePushState` (seven rows); `shouldOffer` (eight rows, gap boundaries);
`parsePushData` (the five inputs of checklist 10, plus `app_badge` in either position, plus over-long text);
`buildPush` (each of the eight rows of 4.12, sealed and discreet variants, `{n}` filling, body rule for
bundles); `fitPayload` (four steps, a 5 KB body, multi-byte text cut on code points); `topicFor` (32 characters
from the URL-safe alphabet, stable); `vapidAuthorization` (checklist 13, and JWT reuse inside the margin);
subscription checks (checklist 16); `Retry-After` parsing (seconds, HTTP date, missing, absurd).

**Dispatcher scenarios** on `PushHost` fakes with a manual clock: burst of five writes to one notice → one
push; present with ack → no push; present without ack → push after settle plus wait; resolve during settle → no
push; quiet-hours hold then morning tide (checklist 17); quiet tide ending at night → morning tide; turn bundle
after three hours; touch budget across a DayKey rollover at 04:00 local; foreground event empties `push_held`;
404 deletes the row and the next notice routes `no-push`; counters untouched when every device fails; digest
slot with present, away, tucked and plain cases; farewell sent once.

**Client flows** on `createFakePushPlatform()`: `ask` for granted, denied, dismissed and server-down;
`healthCheck` for the seven steps of 4.4; `disable`; badge cleared on foreground; offer chip timing.

**Shared tests:** `copy.lint.test.ts` over both string files; the failing fixture of 6.1; the `push-sw.js`
parity test.

### 11.4 Risks

| Risk | Mitigation |
|---|---|
| iOS revokes a subscription after pushes that show nothing | Declarative payload on iOS 18.4+; the handler always shows, with a fallback inside `catch`; no silent or data-only push exists in the type system. |
| iOS drops subscriptions without an event | Health check on every open; 404 / 410 clean-up; the app is complete without push. |
| A zombie socket makes an absent member look present | `fg` heartbeat with a 45 s limit, plus the ack proof before trusting `present`. |
| One alarm per Durable Object | `requestAlarm` / `nextAlarmAt` multiplexing owned by `RaftRoom`; this kit never calls the alarm API itself. |
| The Worker cannot import from `src/` | `NotifyLogic` is injected, so only one Worker file needs the path; the logic stays single-source. |
| Apple is strict about the JWT | `sub` is a plain `https:` URL; `aud` is exactly the endpoint origin; `exp` 12 h. If Apple answers 403, try a `mailto:` subject before anything else. |
| A push lands for something already resolved | Accepted: it opens a resolved bottle. Topic and tag replace queued duplicates. |
| The platform SDK and `RaftRoom` are not final | `platform.ts` on the client and `PushHost` on the Worker are the only seams; both have fakes. |
| Library and platform details newer than this spec (Durable Object alarms and SQLite storage, hono 5, wrangler 4) | Check current documentation before coding against them (PLATFORM.md section 1). |

**Device testing list** (nothing in this spec was run on a phone; do these before calling push done):

1. iOS 18.4+ installed app: declarative payload shows with the app closed; where `app_badge` must sit; whether
   `tag` replaces an earlier notification; whether `navigate` to `/?n={id}` cold-starts on the right screen.
2. iOS 16.4 to 18.3: the classic `push` handler shows the same payload; where a tap lands (root or deep link).
3. iOS: `Notification.requestPermission()` as the first await in the tap handler shows the prompt; the prompt
   does not appear from a chip timer or on load.
4. iOS: delete and re-add the Home Screen icon → state returns to `not-asked`; the old row dies on its first 410.
5. iOS: after "Don't Allow", the denied path in 6.3 matches the real Settings screens.
6. Android 13+ WebAPK with current Chrome: permission flow, the lighter prompt resolving `default`, `renotify`
   behaviour with tags, the monochrome badge icon.
7. Both: a push sent while the app is in the foreground on one device and closed on another.
8. Both: phone offline past the TTL → nothing arrives late; inbox still complete.
9. Worker: CPU time of one encrypted push on the plan in use; three devices in one fan-out.
10. Apple and FCM answers to a deliberately bad JWT and to an expired subscription (expect 403, and 404 or 410).
11. Quiet hours with the two phones in different time zones.
12. Badge: set by a push with the app closed, cleared on open, hidden when the user disables badges in Settings.

### 11.5 Review gate (overview 13)

No decay, loss or counter that falls. Nothing shows which partner did less. No read receipts, last-seen or
activity log: the foreground signal never leaves the Durable Object, the debug log is the member's own and holds
no content. No reward for allowing, tapping or opening. Nothing expires that a member owns (a push TTL only
drops a duplicate of something that is in the inbox). No blocking screen. No countdown. No class-D text can be
written: lock-screen strings pass nudge lint and the bundle lines describe what arrived, never what is pending.

### 11.6 v1 versus later

**v1 (must have):** both halves; the six states; the explainer sheet with config-driven budget numbers; offer
rules and the first-turn chip; `ask`, `disable`, health check; badge clear on open and `app_badge` in every
push; service-worker handlers with the fallback; VAPID and aes128gcm with the vector test; the four REST routes
with endpoint checks; `decide` and `decideDigest` with table tests; the pipeline with settle, ack proof, holds,
the morning tide, the turn bundle, the daily bottle and the farewell; status handling for 404, 410, 413, 429 and
5xx; counters per recipient DayKey; `push_log` and the debug route.

**Later:** Android notification actions ("Open", "Quiet for an hour"); Android share target and manifest
shortcuts (overview section 12); a "send me a sample" button in settings; a sender-side kind status ("lands at
8:00") that reveals nothing about the partner's activity; `pushedAt` shared with `meta-notify` so launch routing
counts from the push; per-kind mutes; recalling a shown notification when its bottle is resolved on Android;
localised lock-screen text; per-device names and a device list in settings; richer Android visuals (large icon,
image); a nightly sweep of subscriptions with no success for 60 days.

---

## 12. Changes (after review against PLATFORM.md section 16 and the code so far)

The spec now describes what `src/kits/meta-push` already does. "(code)" marks what the code still does differently.

1. **Store of record**: bottles come from `core.inbox` joined with `meta-notify.notices`; there is no
   `meta-notify.inbox`. The fallback for items without an extra, the freshness test and `push_seen` are written down.
2. **Place**: the Worker half lives in `src/kits/meta-push/server/`, is mounted by the Worker, and gets `meta-notify`'s
   logic as a `NotifyLogic` argument.
3. `PushHost`: `send` may be null, `newId` added, `getDoc` / `listDocs` untyped. `PushDispatcher` takes `(host, logic)` and
   has `onSubscriptionsChanged` and `recent`.
4. Tables: `push_seen` is new, `push_member` has `tz`, `push_retry` has `push_id`, `member_id`, `kind`, `count_json`.
5. (code) **Headline kinds** in `server/payload.ts`: `raftday.today` replaces `recap.raft-day`, because the Almanac now
   sends the only Raft Day notice.
6. The shell mounts the kit through `shell.ts`; nothing is passed into onboarding by the shell.
7. Built since, and different from the text above on purpose: the 18 points under "Deviations from the spec" in
   `src/kits/meta-push/README.md`. The ones that change behaviour: no row is deleted for `needs-install` (1), a retry looks
   at the clock again (3), the wait for proof follows the newest send up to 45 s (11), 5xx never counts towards the eight
   failures (12), registration is daily (13), a phone resting after a 429 still counts as reachable (14).
8. 11.2 lists what `@/core/sdk` and `worker/` must add, including the alarm that today stops when no socket is open.
