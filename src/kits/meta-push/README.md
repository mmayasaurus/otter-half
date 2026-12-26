# meta-push: Tide Signal

Web push for the Raft: the one honest moment that asks for permission, this phone's subscription, the icon badge,
and the server pipeline that decides whether a bottle may ring. A feature never calls this kit. It calls
`notify.send()` from `@/core/notify`; everything here follows from that.

- **Client half:** `src/kits/meta-push/` (this folder's `index.ts`). Safe to call on any phone, with or without push.
- **Worker half:** `server/`. Never part of the app bundle. `worker/src/push.ts` and `worker/src/raft.ts` mount it
  (`worker/README.md`, "Web push"). While the server has no VAPID keys, as the shared local Worker, `pushState()` is
  `unsupported` (or `needs-install` in a phone's browser tab) and nothing is offered.

Demo with every state, no session needed: <http://127.0.0.1:5173/src/kits/meta-push/dev/demo.html>
(`?theme=dark`, `?text=200` for large text, `?open=yes|no|paired|solo|settings|almost|offline|install|unsupported|chip`).

## Public API

```ts
import {
  usePush, pushState, setBadge, useBadgeCount, usePushOffer, recentSignals,        // state
  PushRuntime, PushExplainerSheet, PushOfferChip, PushDeniedHelp,                  // components
  derivePushState, systemPathFor, shouldOffer, parsePushData, PUSH_CLIENT_CONFIG,  // pure
} from '@/kits/meta-push';
import type { PushState, PushMoment, PushControls, PushOffer, PushSignal } from '@/kits/meta-push';
```

| Export | Signature | Notes |
|---|---|---|
| `usePush` | `() => { state, ask(), disable(), healthCheck() }` | `ask` only inside a tap. `disable` is this phone only. `healthCheck` never prompts and never shows anything. |
| `pushState` | `() => PushState` | The same state outside React. |
| `setBadge` | `(count: number) => void` | 0 clears; capped at 99; nothing happens where unsupported. |
| `useBadgeCount` | `() => number` | Things from the partner that need a tap, live. |
| `usePushOffer` | `() => { moment: 'first-turn' \| null, open(), dismiss() }` | What the chip shows. |
| `recentSignals` | `() => Promise<PushSignal[]>` | My last 40 delivery decisions, without any content. Rejects when the server cannot be reached. |
| `PushExplainerSheet` | `{ moment, onDone(state) }` | Render it as the result of a tap; unmount it in `onDone`, which is called once. Closed while the phone is still asking, it hands over the state as it is then; `usePush()` hears a later answer. |
| `PushDeniedHelp` | `{ compact? }` | The way back through the system settings. `compact` leaves out the heading. |
| `PushRuntime`, `PushOfferChip` | no props | Already mounted through `shell.ts` in `app.overlay`. Do not mount them again. |
| `derivePushState` | `(env: PushEnv) => PushState` | |
| `shouldOffer` | `(o: OfferState, c) => boolean` | |
| `systemPathFor` | `(platform) => string[]` | |
| `parsePushData` | `(text: string \| null, origin?: string) => ShownPush` | Never throws. |

`PushState`:

| State | Meaning | What a settings card offers |
|---|---|---|
| `unsupported` | this browser cannot, or the server has no keys | nothing |
| `needs-install` | a phone's browser tab | how to add the app to the Home Screen |
| `not-asked` | can ask; also after "Turn off on this phone" | the sheet |
| `denied` | the system said no | `PushDeniedHelp` and `healthCheck` |
| `subscribed` | on | `disable` |
| `lapsed` | allowed, but not connected yet | `healthCheck` |

### The settings card

It is already there: `ui/PushStateCard.tsx` fills the slot `meta-settings.push` through `shell.ts`, at the top of the
Locker's Notifications page. It tells the causes of `unsupported` apart: this browser, a server without push, out of
range, still looking. Another screen that wants its own can do this:

```tsx
const { state, disable, healthCheck } = usePush();
const [asking, setAsking] = useState(false);

{state === 'not-asked' && <Button onClick={() => setAsking(true)}>Turn on</Button>}
{state === 'subscribed' && <Button onClick={() => void disable()}>Turn off on this phone</Button>}
{state === 'lapsed' && <Button onClick={() => void healthCheck()}>Try again</Button>}
{state === 'denied' && <PushDeniedHelp compact />}
{asking && <PushExplainerSheet moment="settings" onDone={() => setAsking(false)} />}
```

### Do and do not

- Do open the sheet from a tap, and never the system prompt on its own.
- Do treat every answer the same. "Not now" is a complete answer: no second line, no reward either way.
- Do not write a function that sends a push, or that tells whether the partner has push on. There is none on purpose.
- Do not raise the icon badge from the app. It means "something arrived since you last looked".
- Do not repeat a budget number in copy. The sheet reads them from `NOTIFY_CONFIG.budget`.

## How it behaves

- **Offers.** The chip appears 1.5 s after I hand my partner a turn, once per session, on shell screens only (never
  over a game), for 12 s. At most three counted offers per phone, 7 and 30 days apart. Settings never counts.
- **Health check.** At start, after 30 minutes away, when back in range with a half-made registration, and when the
  system permission changes. It repairs a lost subscription, a changed server key, a new time zone, and registers
  once a day, which brings back a row the server has lost.
- **Opening the app** clears the badge and every notification still shown.
- **A tapped notification** opens `/?n=<id>`; `meta-notify` routes it. If it has not after 600 ms, `PushRuntime`
  opens the bottle itself.

## Data

No synced documents. Reads `core.inbox` and, through `@/core/notify`, the inbox view and my own settings.

| Device pref | Shape |
|---|---|
| `push.key` | `{ key: string; at: number }` |
| `push.offers` | `{ count: number; lastAt: number \| null }` |
| `push.optOut` | `boolean` |
| `push.endpointHash`, `push.tz` | `string` |
| `push.registeredAt` | `number` |

On the server: D1 `push_subscriptions` (`server/push_subscriptions.sql`) and the `push_*` tables inside the Raft's
Durable Object (`server/store.ts`). `push_log` keeps 40 rows per member and never a title, a body or a link.
`push_retry` keeps what a push was about (ids), never what it said.

## The Worker half

`server/index.ts` exports `PushDispatcher` (the pipeline: settle, decide, ring, hold, bundle, daily bottle, retries),
`decide` and `decideDigest` (pure verdicts), `buildPush` and `fitPayload` (the words), `sendPushDetailed`,
`encryptPayload` and `vapidAuthorization` (the wire), `PushStore` and `d1Subs` (storage) and the route functions.
`node src/kits/meta-push/server/keygen.mjs` prints a key pair; its second line is a secret.

**A push knows only what its reader may see.** The host answers `getDoc` and `listDocs` for a viewer, by the same rule as
every other read, and the dispatcher always asks as the member whose phone would ring. A bottle that its author keeps
private, or that is still sealed, does not ring and is not counted; a sealed one rings when it opens. Settings that the
partner wrote do not count: a member's own are the private ones under their id (or `<id>.<random>`) that nobody else can
read, the newest of them (`ownPrefsOf` in `server/notice.ts`). A class muted for a group of modules (`prefs.muted`,
`useMutedClasses` of `meta-notify`) neither rings nor is counted in the daily bottle.

```ts
decide(logic, notice, recipient, nowMs)   // → { how: 'push-now' | 'hold-until' | 'toast' | 'inbox-only', at?, reason }
```

How it behaves when things go wrong:

| What happens | What the pipeline does |
|---|---|
| The recipient seems to be looking, but their phone does not confirm the bottle | Waits 12 s after the newest send. A phone that confirms anything is awake; a silent one rings after 45 s at the latest. |
| D1 cannot be read | The row stays in its queue and comes back after 1, 2, 4, 8, then every 15 minutes. The alarm never asks for less than a second. The daily bottle gives its slot up after half an hour. |
| Push service down (no answer, 5xx) | One more try after a minute. It does not count against the phone. |
| Push service lets a request run into its 10 s limit | Nothing more is sent to that host for a minute. What was meant for it waits, and that wait is not a try. The two members are served side by side, and one alarm starts nothing new after 20 s, so nobody else waits. |
| 429 | The phone rests as long as it was told. Bottles that arrive meanwhile wait for it and ring afterwards, unless they are settled or the app is opened. |
| 404, 410 | The row goes. |
| 400 and keys that do not work | Counted; eight in a row delete the row. The member's other phones ring as usual. |
| 401, 403 | The push service refuses the server's own key. In the Worker's log as `push.rejected`, never counted against a phone. |
| The two VAPID keys are not a pair | The same as no keys: 503, nothing is stored or sent, and one line in the log. |
| The phone signs out while it registers | Nothing is kept. A row counts only while its device is signed in. |
| The Raft is deleted during a send | `stop()`: the request that is out cannot be called back, and nothing follows it. |
| More than 20 different bottles from the partner rang within an hour | The next ones only go to the inbox (`hour-limit`). A bottle that is sent again, as a chat does, counts once. |
| A bundle or daily bottle has to be tried again | Its words are made again from what is still unopened. One left is pushed as itself, none left is silence. |

## Testing

`testing.ts` has `createFakePushPlatform(options)`: a phone, a server and prefs in memory, with every call recorded.

```ts
const phone = createFakePushPlatform({ answer: 'denied' });
const store = createPushStore({ ...phone, now: () => 0 });
await store.prepare();
await store.ask(); // 'denied'
```

- `./node_modules/.bin/vitest run src/kits/meta-push`: unit tests. The dispatcher runs its real SQL on Node's SQLite.
- `node scripts/play.mjs meta-push`: the demo on two phones, light and dark.
- `worker/test/raft.push.test.ts` runs the real `RaftRoom` with this code; `worker/test/push.test.ts` the routes.
- The mounting patch was also run in a scratch copy of the Worker under `wrangler dev` (last on 2026-12-26, against
  that day's Worker), against a local stand-in for the push service that checked the signature and decrypted the
  message: a bottle rang 2.6 s after it was written; a member in the app with proof was not rung; one that only looked
  present was rung after 14.6 s; three spread-out sends of one bottle to a phone that confirmed them never rang; a key
  that is no key was refused; a phone pushed out by the device limit lost its row; four quick edits of one bottle rang
  once; nothing rang after switching off, signing out, or deleting the Raft. A held turn sent again as a note was last
  checked there with the patch before this one; the unit tests cover it.
- Repeated there after a review (2026-12-26), with that review's cases: private and sealed items, settings written by the
  partner, a registration overtaken by its sign-out, a push service that hangs or refuses, a loop of 25 bottles, a Raft
  deleted during a send, and two keys that are not a pair.
- **Not tested:** a real push service, a real phone, and the system's own handling of the payload on iOS.

## Deviations from the spec

The spec was revised on 2026-12-25 (its section 12) and now describes the inbox join, the place of the Worker half,
the injected `NotifyLogic`, the tables and `sendPushDetailed` as built. What still differs:

1. **`needs-install` and `unsupported` do not delete the server's row** in a health check (spec 4.4 step 3). An
   Android browser tab shares its storage and subscription with the installed app, so opening a link in the browser
   would have switched the app off. A service worker that starts slowly would have done the same.
2. **`shouldOffer` takes `optedOut`** as an optional field of its second argument; `parsePushData` an optional origin.
3. **A retry looks at the clock again.** One that would ring inside quiet hours waits for the morning.
4. The chip shows on shell screens only (`featureId === null`). The spec's `holdRef` flag has no counterpart in the
   shell.
5. The sheet's rows have a short title and a text; with no partner aboard the lines do not name one.
6. `recentSignals()` is an addition, for the diagnostics screen. `meta-settings` does not show it yet.
7. `worker/src/push.ts` builds `sealedLine` from `meta-notify/nudgeStrings.ts` and `pick` of `meta-voice/text.ts`
   instead of `logic/notice.ts`, so the Worker build needs no `@/` alias.
8. **The Locker card is drawn here** (`meta-settings` 4.8 asks for it; this kit's spec section 9 says it owns none).
9. **A server without push has its own line** ("not part of this Raft yet") in the sheet and the card. The spec's line
   blames the browser, which would be untrue on a phone that can.
10. **A bottle sent again** replaces its earlier send everywhere: an older hold or retry never rings a second time, and
    a retry carries the words and the badge as they are at that moment.
11. **The wait for proof follows the newest send** (the spec has one fixed wait of 12 s after the first). Two notes and a
    third a few seconds later used to ring a phone in the hand of its owner. Capped at 45 s for a silent phone.
12. **5xx and "no answer" do not count towards the eight failures.** Four bottles during a 20-minute outage would have
    deleted the subscription while the phone still said "On".
13. **Re-registration is daily**, not weekly.
14. **A member whose phones all rest after a 429 still counts as reachable**: the bottle waits instead of falling silent.
15. **The tables** `push_pending` and `push_retry` have other columns than the spec lists; `push_stall` and `push_rung` are
    new. A new table appears by itself in Rafts that exist; a new column would need an `ALTER TABLE`.
16. **The two buttons of the sheet stand side by side** and wrap when large text needs the width; "Turn on" is then on
    top. On short phones the picture is smaller, and with text at about one and a half times the size it steps aside.
17. **Bottles of the partner have a limit after all**: 20 different ones per hour and member (`PUSH_CONFIG.partnerLimit`).
    The spec leaves them unlimited, and real use stays far below; it stops a feature that sends in a loop.
18. **`getDoc` and `listDocs` take the viewer.** The spec says "private documents included"; meant are the member's own.

Not built: everything in the spec's "Later" list (11.6). The dot on the tab bar belongs to the shell; its number is
`useBadgeCount()`.
