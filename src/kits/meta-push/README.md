# meta-push: Tide Signal

Web push for the Raft: the one honest moment that asks for permission, this phone's subscription, the icon badge,
and the server pipeline that decides whether a bottle may ring. A feature never calls this kit. It calls
`notify.send()` from `@/core/notify`; everything here follows from that.

- **Client half:** `src/kits/meta-push/` (this folder's `index.ts`). Safe to call on any phone, with or without push.
- **Worker half:** `server/`. Never part of the app bundle. It is complete and tested, and **not mounted yet**: the
  exact changes are in [docs/requests/meta-push--worker-endpoint.md](../../../docs/requests/meta-push--worker-endpoint.md).
  Until they land, `pushState()` is `unsupported` (or `needs-install` in a phone's browser tab) and nothing is offered.

Demo with every state, no session needed: <http://127.0.0.1:5173/src/kits/meta-push/dev/demo.html>
(`?theme=dark`, `?open=yes|no|paired|solo|settings|almost|offline|install|unsupported|chip`).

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
| `PushExplainerSheet` | `{ moment, onDone(state) }` | Render it as the result of a tap; unmount it in `onDone`, which is called once. |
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
  again every 7 days.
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

## The Worker half

`server/index.ts` exports `PushDispatcher` (the pipeline: settle, decide, ring, hold, bundle, daily bottle, retries),
`decide` and `decideDigest` (pure verdicts), `buildPush` and `fitPayload` (the words), `sendPushDetailed`,
`encryptPayload` and `vapidAuthorization` (the wire), `PushStore` and `d1Subs` (storage) and the route functions.
`node src/kits/meta-push/server/keygen.mjs` prints a key pair; its second line is a secret.

```ts
decide(logic, notice, recipient, nowMs)   // → { how: 'push-now' | 'hold-until' | 'toast' | 'inbox-only', at?, reason }
```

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
- The mounting patch was also run in a scratch copy of the Worker under `wrangler dev` (last on 2026-12-26), against a
  local stand-in for the push service that checked the signature and decrypted the message: a bottle rang 2.6 s after it
  was written; a member in the app with proof was not rung; one that only looked present was rung after 14.6 s; four
  quick edits of one bottle rang once; a held turn sent again as a note rang once; nothing rang after switching off,
  signing out, or deleting the Raft.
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
7. The mounting patch builds `sealedLine` from `meta-notify/nudgeStrings.ts` and `pick` of `meta-voice/text.ts`
   instead of `logic/notice.ts`, so the Worker build needs no `@/` alias.
8. **The Locker card is drawn here** (`meta-settings` 4.8 asks for it; this kit's spec section 9 says it owns none).
9. **A server without push has its own line** ("not part of this Raft yet") in the sheet and the card. The spec's line
   blames the browser, which would be untrue on a phone that can.
10. **A bottle sent again** replaces its earlier send everywhere: an older hold or retry never rings a second time, and
    a retry carries the words and the badge as they are at that moment.

Not built: everything in the spec's "Later" list (11.6). The dot on the tab bar belongs to the shell; its number is
`useBadgeCount()`.
