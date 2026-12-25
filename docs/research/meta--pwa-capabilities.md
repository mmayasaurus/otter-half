# Research: What an installed web app can do on phones (late 2026)

Domain: cross-cutting systems (economy, home, onboarding, notifications)
Angle: PWA capabilities on iOS Safari (Home Screen web apps) and Android Chrome (WebAPK), as of December 2026.
Stack assumed: React 19 + Vite SPA on Netlify, Cloudflare Worker + D1 + one Durable Object per Raft.

How to read this: every claim carries a confidence tag.

- **[S]** = confirmed by a search result in this pass (see Sources).
- **[K]** = long-standing platform behaviour from prior knowledge, not re-verified today.
- **[?]** = single source, conflicting sources, or unverified. Needs a real-device test before a spec depends on it.

Research limits: 25 searches. Direct page fetches of webkit.org and dev.to failed (hosts not reachable from this
session), so WebKit details come from search summaries plus prior knowledge. Nothing here was tested on a device.

---

## 0. The ten facts that should shape the platform

1. **iOS push works only for the installed Home Screen web app** (iOS 16.4+). In a Safari tab `PushManager` and
   `Notification` do not exist. Permission must be requested from a tap. [S]
2. **iOS revokes push subscriptions that receive pushes without showing a notification** (reported threshold: about
   three). Every push must show something. iOS has no `pushsubscriptionchange`. [S]
3. **Declarative Web Push (iOS 18.4+)** lets the OS show the notification from a JSON payload with no service-worker
   JavaScript, and the same payload still works through a normal `push` handler elsewhere. Use it as the single
   payload format. [S]
4. **The installed iOS app has its own storage, separate from Safari.** Anything a partner did in the Safari tab
   before installing (join code, identity) is not there after install. Deleting the icon deletes the data and the
   push subscription. [S for deletion; K for isolation]
5. **iOS suspends the app within seconds of backgrounding.** WebSockets die, timers freeze, and the process is often
   killed, so returning can be a cold start at `start_url`. Realtime must resync by revision on every resume. [K, S]
6. **No Background Sync on iOS.** Offline writes flush only while the app is open. [S]
7. **No `navigator.vibrate` on iOS.** The only haptic route is a fragile trick. Haptics are Android-first. [S]
8. **iOS 26 changed Add to Home Screen** (every site opens as a web app by default) **and brought safe-area and
   viewport regressions** in standalone mode. Layout must not trust a single unit. [S]
9. **Badging works on iOS (with notification permission) but not on Android Chrome.** Share Target and manifest
   shortcuts are the reverse: Android only. [S]
10. **A Cloudflare Worker can send Web Push with nothing but WebCrypto and `fetch`.** No Node library is needed. [S]

---

## 1. Capability matrix

| Capability | iOS Home Screen web app | Android Chrome (installed) | Recommendation for Otter Half |
|---|---|---|---|
| Install prompt | Manual: Share, Add to Home Screen. No API. iOS 26: "Open as Web App" on by default [S] | `beforeinstallprompt` custom button, plus menu "Install app" [S] | Own install screen with per-platform steps |
| Web Push | 16.4+, installed only, tap-gated permission [S] | Yes, also in tab [K] | Ask after install, after first meaningful moment |
| Declarative Web Push | 18.4+ [S] | No (falls back to `push` event) [S] | One payload format for all |
| Notification actions / images | No buttons, no big image [K] | Up to 2 actions, image, badge icon [K] | Design for title + body only |
| App icon badge | Yes, needs notification permission [S] | No (system dots only) [S] | Badge = "waiting from partner" count; in-app dot fallback |
| Background Sync / Periodic | No [S] | One-off yes; periodic limited [S] | Flush on open/resume; never depend on it |
| Persistent storage | `persist()` exists; heuristic favours installed apps [S] | Auto-granted by heuristics [S] | Call it; treat server as source of truth |
| 7-day script-storage cap | Safari tabs yes; installed app exempt per web.dev, with a contradicting bug report [S, ?] | n/a | Install is the durability story; keep recovery path |
| Camera / library via `<input type=file>` | Yes (sheet: library, camera, files) [K] | Yes [K] | Use this, not `getUserMedia` |
| `getUserMedia` camera | Works but permission re-prompts, stream bugs in standalone [S] | Yes [K] | Avoid in v1 |
| Web Share (outbound) | Yes (12.2+), files supported in recent versions [S, K] | Yes [K] | Share invite links and memory cards |
| Share Target (inbound) | No (WebKit bug open since 2019) [S] | Yes [S] | Android bonus; "paste" button on iOS |
| Vibration | No [S] | Yes, after user activation [K] | Haptics kit is a no-op on iOS |
| Screen Wake Lock | Safari 16.4+; fixed for installed apps in 18.4 [S] | Yes [K] | Use for live games and calm sessions |
| WebAudio | Needs gesture; silent switch mutes by default [S] | Needs gesture [K] | Unlock on first tap; `audioSession.type = 'ambient'` |
| Safe-area insets | Yes, with iOS 26 regressions [S] | Meaningful with edge-to-edge [?] | Defensive CSS (section 12) |
| Orientation lock | Manifest `orientation` not reliably honoured; `lock()` needs fullscreen [?] | Manifest `orientation` honoured [K] | CSS-only portrait handling |
| Manifest shortcuts | No [S] | Yes [S] | Android bonus; in-app quick dock everywhere |
| Links open in the installed app | No (open in Safari); iOS 26 change reported by one user [?] | Yes, within scope [K] | Never rely on links between partners; use inbox + push |
| Splash screen | Needs per-device `apple-touch-startup-image` [S] | Generated from manifest [S] | Fast inline first paint instead |

---

## 2. Install flow and prompts

### iOS (Safari, iOS 16.4 to 26.x)

- Only route: Share sheet, "Add to Home Screen". No programmatic prompt, no install event. [K]
- iOS 26: every site added to the Home Screen opens as a web app by default; the sheet has an "Open as Web App"
  switch that is on unless the user turns it off. A manifest is still used for name and icons. [S]
- A user can switch that off and get a plain bookmark, which opens in Safari with no push. Detect at runtime with
  `navigator.standalone === true` or `matchMedia('(display-mode: standalone)')`. [S, K]
- Third-party iOS browsers can also add to Home Screen since 16.4; in-app browsers (social apps' web views) cannot. [K]
- EU: Apple planned to remove Home Screen web apps in iOS 17.4, then reversed in March 2024. They remain. [S]
- Removing the icon deletes the app's website data and its push subscription. [S]
- One forum thread reports Add to Home Screen misbehaving for bookmarks on iOS 26; unresolved. [?]

### Android (Chrome)

- Classic criteria: HTTPS, manifest with `name` or `short_name`, 192 px and 512 px icons, `start_url`, `display` of
  `standalone` / `fullscreen` / `minimal-ui`, and some engagement. [S]
- The service-worker requirement was loosened (Chrome ignores empty fetch handlers and supplies a default offline
  page); exact 2026 rules were not confirmed. We ship a real service worker anyway. [S, ?]
- `beforeinstallprompt` (Chrome, Edge, Samsung Internet): stash the event, call `prompt()` from our own button,
  listen for `appinstalled`. [S]
- Installs as a WebAPK on devices with Google Play services: app drawer entry, own task, system app settings. [S]
- `screenshots` and `description` in the manifest produce a richer install sheet. [K]

### Pitfalls

- Storage isolation on iOS breaks "open invite link, then install". The installed app starts empty.
- iOS cold launch always opens `start_url`, not the last screen. [K]
- Detecting "installed but opened in Safari anyway" is impossible; just show the install card when not standalone.

### Recommendation

- A dedicated `/install` screen with animated, platform-specific steps (three steps on iOS; one button on Android).
- Do the real onboarding **inside the installed app**. In a browser tab offer only a preview plus install steps.
- Pair with a short typed code (for example four friendly words) instead of relying on the link surviving install.
  Add a "Paste code" button (clipboard read on tap shows the iOS paste bubble). [K]
- Optional enhancement, test first: point `<link rel="manifest">` at a manifest whose `start_url` carries the invite
  code so the first standalone launch already knows it. [?]
- Persist the current route and restore it on cold launch if it is under about 30 minutes old.

---

## 3. Web Push

### Requirements and behaviour

| Topic | iOS | Android Chrome |
|---|---|---|
| Availability | 16.4+, installed web app only [S] | Tab or installed [K] |
| Permission | Must come from a direct user tap [S] | Tap strongly advised; Chrome 155+ uses a lighter, non-blocking prompt that can time out and resolve `'default'` [S] |
| Re-asking after "Don't Allow" | Not possible; user must change it in Settings [K] | Site controls; watch `permissions.query({name:'notifications'})` for late opt-in [S] |
| Auto-revocation | Subscription revoked after pushes that show nothing [S] | Chrome may revoke for low-engagement, high-volume sites; installed web apps are exempt [S] |
| Silent push | Not allowed; `userVisibleOnly: true` is a promise [S] | Not allowed in practice [K] |
| `pushsubscriptionchange` | Not supported [S] | Supported, rarely fires [K] |
| Delivery proof | 201 from Apple is not proof; reports of 201 with nothing delivered [S, ?] | 201 from FCM is usually reliable [K] |
| Payload limit | Push services must accept 4096 bytes; about 3993 usable after encryption overhead. Apple reports `PayloadIsTooLarge` [S] | Same [S] |
| Look | App icon and app name; title + body; no buttons, no large image [K] | Title, body, large icon, monochrome badge icon, image, 2 actions, vibrate pattern [K] |
| Focus / summary | Web apps appear as apps in Focus and notification settings [K] | Per-app channel settings for the WebAPK [K] |

- Push services to expect: `web.push.apple.com` (allow `*.push.apple.com`), `fcm.googleapis.com`,
  `updates.push.services.mozilla.com`. [S, K]
- Payloads are encrypted end to end between our Worker and the browser (RFC 8291), so the push service cannot read
  them. The lock screen can, which matters for surprises and private notes. [K]
- Local scheduled notifications do not exist on the web. Anything timed must be a server push (Durable Object alarm). [K]

### Declarative Web Push (iOS/iPadOS 18.4+, macOS Safari 18.5+)

- JSON payload marked with `"web_push": 8030` and a `notification` object (`title` required; `navigate` URL; `body`,
  `tag`, `lang`, `dir`, `silent`, and others). The OS shows it without running service-worker code. [S]
- Can set the app badge on Home Screen web apps. Sources disagree on whether `app_badge` sits at the top level or
  inside `notification`; test on device. [?]
- `mutable: true` (present in one spec draft, absent in others) asks the browser to also fire the `push` event so
  JavaScript may adjust the notification. [?]
- Subscription still uses the normal Push API; `window.pushManager` also exists so a service worker is optional. [S]
- Backwards compatible: browsers without support deliver the same JSON to the `push` event, where our handler reads
  it and calls `showNotification`. [S]
- Known bug: `tag` coalescing reported not working with declarative push on iOS 18.4. [S]
- Why it matters: no JavaScript means no accidental "silent push" strike and the `navigate` URL is opened by the OS,
  which sidesteps the old "notification opens the root instead of the deep link" bug. [S, K]

### Known iOS click-through problems (classic push)

- `clients.openWindow(deepLink)` opened the app root instead of the URL (WebKit bugs from 2023; fix status unknown). [S]
- The window client launched by a notification is briefly inert, so a `postMessage` right after launch can be lost. [S]
- Mitigation that does not depend on the bug status: the inbox document is the source of truth. On every launch and
  resume, the app asks the platform "is there an unconsumed notification target newer than N seconds?" and routes
  there. Clicking a notification then only needs to open the app.

### Permission UX recommendation

1. Never ask on first launch. Ask after the first moment where a nudge is obviously useful (sent a first turn,
   partner not online): "Want a little wave when it's your turn?"
2. Own pre-prompt sheet first, with a "Not now" that really means not now (re-offer later, at most a few times).
3. On tap, call `Notification.requestPermission()` then `pushManager.subscribe({ userVisibleOnly: true,
   applicationServerKey })` in the same gesture chain. Pass the key as a `Uint8Array`. [K]
4. On every app open: `getSubscription()`; if null while permission is `granted`, re-subscribe and re-register. [S]
5. If denied, show a calm settings card with the path (Settings, Notifications, Otter Half). Everything still works
   through the in-app inbox.

### Server-side policy recommendation (fits "no nagging")

- Presence-aware: if the recipient has a live foreground socket in the Raft Durable Object, deliver an in-app toast
  and skip the push. Clients send an explicit "going to background" message on `visibilitychange`/`pagehide`, and the
  Durable Object also uses a heartbeat timeout, because suspended iOS sockets do not close cleanly. [K]
- Coalesce per topic: `tag` in the payload plus the `Topic` request header, so five moves in a game are one banner.
- Per-recipient daily budget and quiet hours in the recipient's time zone, enforced in the Worker.
- Never push a member about their own action; never push streak or guilt content.
- Privacy level per notification kind: "detailed" or "discreet" (generic text) for anything meant as a surprise.

---

## 4. Sending Web Push from a Cloudflare Worker (VAPID + WebCrypto)

What the Worker must do, per RFC 8292 (VAPID), RFC 8291 (message encryption) and RFC 8188 (aes128gcm):

1. **VAPID JWT** (ES256): header `{typ:"JWT", alg:"ES256"}`, claims `aud` = origin of the subscription endpoint,
   `exp` at most 24 h ahead (use about 12 h), `sub` = `mailto:` or `https:` contact. Sign with ECDSA P-256 SHA-256.
   WebCrypto returns the raw `r||s` signature that JWT needs (no DER conversion). [K]
2. **Encrypt**: fresh ECDH P-256 key pair and 16-byte salt per message; ECDH with the subscription's `p256dh`;
   HKDF-SHA-256 with the subscription's `auth` secret and the info string `"WebPush: info\0" || ua_public || as_public`
   to get the input key; then HKDF with the salt to derive a 16-byte content key and 12-byte nonce; AES-128-GCM over
   `plaintext || 0x02`. Body = `salt(16) || record_size(4) || keyid_len(1)=65 || as_public(65) || ciphertext`. [K]
3. **POST** to the endpoint with `Content-Encoding: aes128gcm`, `Content-Type: application/octet-stream`, `TTL`,
   optional `Urgency` and `Topic`, and `Authorization: vapid t=<jwt>, k=<public key base64url>`. [K]
4. **Handle status**: 201 accepted; 404 or 410 means delete the subscription; 413 payload too large; 429 back off;
   400/403 usually a bad JWT (Apple is strict about `sub` and `aud`). [K, S]

Unrun sketch (verify against the RFC 8291 Appendix A test vector in a unit test before trusting it):

```ts
const te = new TextEncoder();
const cat = (...p: Uint8Array[]) => { const o = new Uint8Array(p.reduce((n, a) => n + a.length, 0)); let i = 0; for (const a of p) { o.set(a, i); i += a.length; } return o; };
const b64u = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const hkdf = async (salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, len: number) =>
  new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info },
    await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), len * 8));

async function vapidHeader(endpoint: string, env: Env) {
  const head = b64u(te.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u(te.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: env.VAPID_SUBJECT })));
  const key = await crypto.subtle.importKey('jwk', JSON.parse(env.VAPID_PRIVATE_JWK), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, te.encode(`${head}.${body}`));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${env.VAPID_PUBLIC_KEY}`;
}

async function encryptPayload(sub: { keys: { p256dh: string; auth: string } }, plaintext: Uint8Array) {
  const uaPub = unb64u(sub.keys.p256dh), auth = unb64u(sub.keys.auth);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const as = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']) as CryptoKeyPair;
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', as.publicKey) as ArrayBuffer);
  const uaKey = await crypto.subtle.importKey('raw', uaPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, as.privateKey, 256));
  const ikm = await hkdf(auth, secret, cat(te.encode('WebPush: info\0'), uaPub, asPub), 32);
  const cek = await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const aes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, cat(plaintext, new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0]), new Uint8Array([65]), asPub, ct);
}
```

- Libraries that already do this on Workers, if we prefer a dependency: `@pushforge/builder`, `web-push-neo`,
  `web-push-browser`, `@block65/webcrypto-web-push`, `webpush-webcrypto`. Maintenance status not checked. The Node
  `web-push` package relies on Node crypto/https and is the wrong fit. [S]
- Given the brief's "no third-party" spirit and the small size (about 80 lines), hand-rolling in the platform Worker
  with a test-vector unit test is reasonable.
- Storage: `push_subscriptions(member_id, endpoint UNIQUE, p256dh, auth, platform, created_at, last_ok_at,
  fail_count)`. A member may have several devices.
- Secrets: VAPID private key as a Worker secret (JWK); public key (65-byte uncompressed point, base64url) is public.
- Scheduling: Durable Object alarms for timed pushes (expedition back, countdown day, daily question at each
  partner's local morning).

Unified payload recommendation (one JSON for both platforms):

```json
{
  "web_push": 8030,
  "notification": {
    "title": "Your turn",
    "body": "Pebble played a move in Four in a Row.",
    "navigate": "https://<app-origin>/f/table-four-row?m=abc123",
    "tag": "table-four-row:abc123"
  },
  "app_badge": 2
}
```

Service-worker `push` handler (non-declarative browsers): parse the same JSON, `event.waitUntil(showNotification(
title, { body, tag, data: { url: navigate } }))`, always, with a generic fallback notification if parsing fails.

---

## 5. Badging API

- iOS/iPadOS 16.4+: `navigator.setAppBadge(n)` / `clearAppBadge()` in installed web apps only; the badge shows only
  if notification permission is granted; the user can hide badges in Settings and the app cannot tell. [S]
- Also callable from the service worker, and settable by a declarative push while the app is closed. [S]
- Android Chrome: not supported; Android shows its own notification dot while a notification is pending. [S]
- Pitfall: a badge with no way to clear it remotely becomes stale. Clear on app open and send the true count with
  every push.
- Recommendation: badge number = items waiting **from the partner** (their move, unread notes). Never count chores,
  goals or streaks. In-app tab dots are the Android equivalent.

---

## 6. Background sync and background execution

- iOS: no Background Sync, no Periodic Background Sync (caniuse lists unsupported through 26.5); one blog claims
  otherwise and is contradicted. [S]
- Android Chrome: one-off `sync` works; periodic sync exists but is throttled by engagement. [S, K]
- iOS kills or freezes the process soon after backgrounding; a request in flight on a poor connection can be lost. [S]
- Recommendation:
  - Outbox in IndexedDB with idempotent operation ids. Flush on start, on `online`, on `visibilitychange` to
    visible, and after socket reconnect.
  - On `visibilitychange` to hidden, try one last flush with `fetch(..., { keepalive: true })`; expect it to fail
    sometimes.
  - On Android, additionally register a one-off `sync` as a bonus path.
  - UI shows "waiting to send" honestly on each queued item.

---

## 7. Storage: persistence, eviction, IndexedDB limits

| Topic | iOS Safari / installed | Android Chrome |
|---|---|---|
| Origin quota | About 60% of disk for browser and Home Screen apps since iOS 17 [S] | About 60% of disk [S] |
| Eviction | Under storage pressure; Safari tabs also lose script-writable storage after 7 days without interaction [S] | Least-recently-used origins first, under disk pressure [K] |
| Installed-app exemption from 7-day rule | web.dev and WebKit say yes; a 2022 bug report described cookies still deleted after 7 days of non-use [S, ?] | n/a |
| `navigator.storage.persist()` | Supported; heuristic considers installed status; no user prompt [S] | Auto-decided by engagement / install / notification permission [S, K] |
| `localStorage` | About 5 MB, synchronous [K] | Same [K] |
| Separate container | Installed app does not share storage with Safari [K] | WebAPK shares Chrome's storage for the origin [K] |

- IndexedDB pitfalls on iOS: connections can be closed when the app is suspended ("connection lost" errors after
  resume), so reopen the database on resume and retry once; avoid very long transactions. [K]
- Store image data as `ArrayBuffer`/`Blob` in IndexedDB or the Cache API; keep the local photo cache bounded (LRU). [K]
- Cross-site cookies between the Netlify origin and the Worker origin are blocked by tracking prevention. Use a
  bearer token kept in IndexedDB, not cookies. Netlify rewrites do not proxy WebSockets, so the socket goes straight
  to the Worker origin. [K]
- Recommendation:
  - The server is the source of truth; the local store is a cache plus an outbox. Any eviction is a re-sync.
  - Call `persist()` after install; show the result in a small "storage health" settings row.
  - The one thing that cannot be re-synced is the identity token. Provide recovery that needs no email: the partner
    issues a one-time re-entry code from their phone, and each member can also view a recovery phrase.

---

## 8. Camera and photo library

- `<input type="file" accept="image/*">`: iOS shows Photo Library / Take Photo / Choose File; Android shows its
  picker. Adding `capture="environment"` or `"user"` jumps straight to the camera. Works in standalone on both. [K]
- iOS converts HEIC to JPEG for `image/*` inputs. [K]
- Phone photos are 12 to 48 megapixels. Decode with `createImageBitmap` (with resize options where supported) and
  draw to a canvas no larger than about 2048 px on the long side; export JPEG/WebP at quality about 0.8 to meet the
  1.5 MB limit. Free canvases afterwards (set width and height to 0) because iOS caps total canvas memory. [K]
- EXIF orientation is applied automatically by current browsers when decoding. [K]
- `getUserMedia` in iOS installed apps: permission is not remembered across sessions, prompts can repeat on route
  changes, and streams have been lost after relaunch. [S]
- Recommendation: v1 uses file inputs only. A live in-app viewfinder is a "later" item behind real-device testing.

---

## 9. Web Share and Share Target

- `navigator.share({ title, text, url })`: iOS 12.2+ and Android Chrome; must be called from a tap. File sharing
  (`navigator.canShare({ files })`) works on current versions of both; iOS file support was not re-confirmed. [S, ?]
- Share Target (`share_target` in the manifest): Android Chrome only, for the installed WebAPK. iOS: unsupported,
  WebKit bug open since 2019. [S]
- Recommendation:
  - Outbound: invite link, and canvas-rendered "memory cards" as image files. Fallback: copy to clipboard.
  - Inbound: add `share_target` (GET with `title`/`text`/`url`) routed to a "Save to the Raft" screen on Android.
    On iOS, a "Paste" button on add-item screens does the same job.

---

## 10. Vibration and haptics

- Android Chrome: `navigator.vibrate(pattern)` works after user activation; follows system haptic settings. [K]
- iOS: `navigator.vibrate` not supported (caniuse). [S]
- iOS workaround: toggling a native `<input type="checkbox" switch>` (Safari 17.4+/18) produces one fixed Taptic
  tick; libraries script a hidden switch. One 2026 source says iOS 26.5 blocks scripted clicks on switches, leaving
  only real taps; a WebKit bug asked for exactly that restriction. Only one intensity exists. [S, ?]
- Recommendation: the Game kit's haptics call is `vibrate` on Android and a silent no-op on iOS. Use real `switch`
  inputs for settings toggles (free native tick on iOS). Every haptic cue must also have a visual and audio cue.

---

## 11. Wake lock

- `navigator.wakeLock.request('screen')`: Chrome Android, Safari 16.4+. Broken in iOS installed apps until fixed in
  18.4. [S]
- Released automatically when the page is hidden; re-request on `visibilitychange`. May be refused in Low Power
  Mode or low battery. [K]
- Recommendation: Live kit and calm exercises hold a wake lock only while a session is active, release on end, and
  fail silently.

---

## 12. Audio autoplay rules

- Both platforms: an `AudioContext` starts suspended until created or resumed inside a user gesture. [S, K]
- iOS: the context can enter an `interrupted`/suspended state after backgrounding, calls or Siri; `resume()` may
  need a fresh tap. [S]
- iOS: by default Web Audio follows the ring/silent switch (ambient behaviour). `navigator.audioSession.type`
  (Safari 16.4+/17) can be set to `'playback'` to ignore the switch or `'ambient'` to mix with the user's music;
  reports of it not always working on iOS 18. Safari only. [S, ?]
- Android: installed apps tend to get a more permissive autoplay allowance, but assume a gesture is needed. [K]
- Recommendation:
  - Game kit creates one shared `AudioContext`, unlocks it on the first `pointerdown`, and re-checks state on
    `visibilitychange` and on the next tap.
  - Set `audioSession.type = 'ambient'` where available so our effects never stop the couple's music and stay quiet
    when the phone is on silent. That is the polite default for a cozy app.
  - Settings: master volume, effects on/off, "sound is off because your phone is on silent" hint on iOS.
  - Notification sounds cannot be customised on the web; custom chimes are in-app only.

---

## 13. Safe areas, viewport units, keyboard, gestures

- Needs `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">` and
  `env(safe-area-inset-*)` padding. iOS status bar style comes from `apple-mobile-web-app-status-bar-style`
  (`default`, `black`, `black-translucent`). [K]
- iOS 26 regressions reported for installed apps: `safe-area-inset-top` returning 0 after 26.1; content no longer
  filling the status-bar area; `viewport-fit=cover` ignored in portrait; `100dvh`/`100vh` leaving a gap at the
  bottom; a measured mismatch between screen height and `visualViewport` height in a `black-translucent` app. Fix
  status per point release is unknown. [S]
- Older standing bug: wrong height values in standalone with `viewport-fit=cover`; `vh` behaved better than `svh`. [S]
- `dvh`/`svh`/`lvh` exist on both platforms (Safari 15.4+, Chrome 108+). In standalone there is no collapsing
  toolbar, so they mostly agree, except where the bugs above bite. [K]
- Keyboard: iOS does not resize the layout viewport when the keyboard opens; use `visualViewport` to keep a chat
  composer visible. Chrome supports `interactive-widget=resizes-content` in the viewport meta. [K]
- Inputs with font size under 16 px make iOS zoom on focus. [K]
- Gestures to neutralise: iOS edge-swipe back in standalone (keep horizontal drag controls away from the left edge),
  Android pull-to-refresh (`overscroll-behavior-y: contain`), double-tap zoom (`touch-action: manipulation`), long
  press callouts and selection on game surfaces (`-webkit-touch-callout: none; user-select: none`), and
  `touch-action: none` on canvases. [K]
- Recommendation (defensive shell):
  - App shell: `position: fixed; inset: 0;` flex column with internal scroll areas, instead of `height: 100dvh` on
    the body.
  - Insets as CSS variables with floors: `--sat: max(env(safe-area-inset-top), 0px)` and a JavaScript fallback that
    sets a minimum top inset on iOS standalone if the reported value is 0 on a notched device.
  - Prefer the `default` status bar style (content starts below the bar) unless the design needs art under it;
    that choice removes most of the iOS 26 risk.
  - A hidden diagnostics screen showing `innerHeight`, `visualViewport`, and inset values, for bug reports.

---

## 14. Orientation

- Android installed: manifest `orientation: "portrait"` is honoured. [K]
- iOS: the manifest member has historically been ignored; `screen.orientation.lock()` is listed as supported from
  16.4 but requires fullscreen, which iPhone web content does not generally have. Treat as unavailable. [?]
- Recommendation: set `orientation: "portrait"` in the manifest, and in CSS show a gentle "turn me upright" otter
  overlay for `(orientation: landscape) and (max-height: 500px)`. For same-room games, rotate half the board with
  CSS instead of locking orientation.

---

## 15. Service-worker caching for the Vite SPA

- Tooling: `vite-plugin-pwa`. `generateSW` writes the worker for us; `injectManifest` lets us write our own and
  inject the precache list. `registerType` is `prompt` (default) or `autoUpdate` (forces `skipWaiting` and
  `clientsClaim`). [S]
- We need custom `push` and `notificationclick` handlers, so use **`injectManifest`**. [K]
- Strategy:

| Resource | Strategy | Notes |
|---|---|---|
| `index.html` | Precached; served for all navigations (navigate fallback) | Deny-list anything that is not an app route |
| Hashed JS/CSS chunks, including lazy feature modules | Precache all | Avoids "failed to fetch dynamically imported module" after a deploy replaces old hashes |
| Bundled content data (word lists, levels) | Precache if modest; otherwise cache-first at runtime with background warm-up | Keep the total precache in the low megabytes |
| Icons, manifest | Precache | |
| API and WebSocket (Worker origin) | Never cached by the service worker | The sync layer owns offline data |
| Photos | Cache-first runtime cache with an entry limit | |

- Updates:
  - Use `prompt`. Show a friendly "fresh version ready" chip; apply on tap, or automatically at the next cold
    launch. Never reload during a live session or a turn.
  - Installed apps stay open for days: call `registration.update()` on resume, throttled to about hourly. [K]
  - Listen for `vite:preloadError` and offer a reload as a last resort. [K]
  - Both phones must speak the same sync protocol: the Durable Object should announce a minimum client version, and
    the client shows "update to keep playing together" when behind.
- Netlify headers (inferred from the general pattern; no Netlify-specific source found): `sw.js`, `index.html` and
  the manifest with `Cache-Control: no-cache`; `/assets/*` with `public, max-age=31536000, immutable`; SPA rewrite
  `/* -> /index.html 200`. [?]

---

## 16. Icons, maskable icons, splash screens

- Manifest: 192 px and 512 px PNG (`purpose: "any"`), plus a separate 512 px `maskable` icon whose important art
  sits inside the central safe zone (a circle of 80% of the width). Do not combine `any maskable` in one entry. [K]
- iOS: `<link rel="apple-touch-icon" href="...180.png">`, PNG, fully opaque (transparent areas turn black), square
  (iOS rounds it). Manifest icons are used as a fallback on newer versions. [S, K]
- Android notification `badge`: 96 px monochrome PNG with alpha, for the status bar. [K]
- Splash:
  - Android builds it from `name`, `background_color` and the icon. [S]
  - iOS needs `apple-touch-startup-image` links, one exact-size image per device (and orientation); otherwise a
    blank screen during launch. A 2024 bug made per-size PNG files mandatory. [S]
- Recommendation:
  - Icons are drawn in SVG in the repo and rasterised to PNG once at build time (committed outputs are fine).
  - Skip the per-device iOS startup image matrix in v1. Instead inline critical CSS and a tiny SVG otter in
    `index.html` with the same background as `background_color`, so the first paint is the splash. Generate startup
    images later with a script if the blank flash is noticeable.
  - Set `theme_color` and `background_color` for both light and dark designs (`<meta name="theme-color" media=...>`).

---

## 17. App shortcuts and deep links

- Manifest `shortcuts`: Android Chrome (long-press the icon; about four shown); Safari on iOS does not support
  them (macOS Safari 17.4 does). [S]
- Link handling:
  - Android: links inside the manifest `scope` open in the installed app. [K]
  - iOS: a link tapped in Messages or Mail opens Safari, not the installed app, and Safari has none of the app's
    data. One user report says iOS 26 can open links in the installed web app; unconfirmed. [?]
  - In iOS standalone, out-of-scope links open in an in-app Safari sheet. [K]
- `launch_handler` (`navigate-existing` / `focus-existing`) is Chromium only. [K]
- Notification click, service worker side: look for an existing window with `clients.matchAll`, focus it and send
  the target route; otherwise `clients.openWindow(url)`. On iOS prefer declarative `navigate`. [S, K]
- Recommendation:
  - Every screen has a stable URL (`/f/<module-id>/...`). Deep links are used by notifications, the inbox, the
    activity feed and Android shortcuts.
  - Do not design any flow where one partner sends the other a URL through another messenger, apart from the
    one-time invite.
  - Shortcuts on Android: "Send a wave", "Today's question", "Shared lists", "My turn". Mirror them in an in-app
    quick-action row so iOS loses nothing.

---

## 18. Other behaviours worth knowing

- Lifecycle: rely on `visibilitychange` and `pagehide`; `beforeunload`/`unload` are unreliable on phones. [K]
- Frame rate: iOS caps `requestAnimationFrame` at 60 fps and drops to about 30 fps in Low Power Mode; game loops
  must be time-based, never frame-counted. [K]
- Canvas: iPhones report device pixel ratio 3; cap the backing-store ratio at 2 for 60 fps on mid-range phones. [K]
- Motion sensors: iOS requires `DeviceMotionEvent.requestPermission()` from a tap; Android needs none. [K]
- Clipboard: write on tap everywhere; read on tap shows a paste confirmation on iOS. [K]
- Speech synthesis is available on both without assets, with uneven voices. [K]
- Voice recording (`MediaRecorder`) produces different formats per platform (AAC in MP4 on iOS, Opus in WebM on
  Android); cross-playback needs testing. Treat voice notes as "later". [?]
- Time zones: read `Intl.DateTimeFormat().resolvedOptions().timeZone` per device and send it with the session, so
  local-day helpers and quiet hours work for long-distance couples. [K]
- View Transitions (same-document) exist in current Chrome and Safari 18+, useful for cozy screen changes; always
  honour `prefers-reduced-motion`. [K]

---

## What people love

- No app store, no account, no review delay: a link and one "Add to Home Screen" and it is theirs. [K]
- Instant updates; tiny download; works offline once cached.
- iOS finally has real push, badges and (since 18.4) wake lock for installed web apps; Declarative Web Push is
  praised for removing service-worker fragility. [S]
- iOS 26 making every Home Screen site open as a web app lowered the "is this installed properly?" confusion. [S]
- On Android, an installed web app feels close to native: app drawer, shortcuts, share target, system settings. [S]
- Privacy: push payloads are end-to-end encrypted and no ad or analytics SDKs are needed. [K]

## What people complain about

- iOS install is hidden behind the Share sheet and cannot be triggered by the app; many users never find it. [S, K]
- iOS push is fragile: subscriptions die silently, deliveries accepted with 201 never arrive, there is no change
  event, and "three strikes" for silent pushes. [S]
- Notification taps on iOS opening the home page instead of the linked screen. [S]
- Data loss: deleting the icon wipes everything; fear of eviction; installed app not sharing the Safari session. [S]
- No vibration on iOS; the switch trick is a hack that Apple appears to be closing. [S, ?]
- iOS 26 layout regressions: safe-area values, status-bar area, gaps at the bottom with `dvh`. [S]
- Camera permission asked again and again in installed apps. [S]
- No background work on iOS: uploads lost when switching apps on a bad connection; no periodic refresh. [S]
- Splash screens on iOS need a pile of per-device images. [S]
- No Share Target or icon shortcuts on iOS; no icon badge number on Android. [S]
- Audio surprises: muted by the silent switch, or stuck after an interruption. [S]
- Chrome's newer quiet permission prompts lower opt-in if the app asks at the wrong moment. [S]

---

## Ideas for Otter Half

Original, two-player, and each shaped by a platform fact above.

1. **Tying the Raft (pairing ritual).** Partner A's installed app shows a four-word tide code. Partner B types or
   pastes it in their installed app (works around storage isolation). Both then press and hold a rope knot at the
   same time over the realtime channel; when both holds overlap for two seconds the Raft is tied and the first Pearl
   drops. If B is not around yet, A's code stays valid for a day and A can explore solo.
2. **"Let me back aboard" (two-person recovery).** If a phone loses its data (icon deleted, eviction, new phone),
   the other partner opens Settings and issues a one-time boarding pass code. No email, no password; the partner is
   the recovery factor. A private recovery phrase covers the case where both phones are lost.
3. **Moving-in day (install as a Cove moment).** In a browser tab the otters are camping on the beach with a
   preview of the Cove. The first standalone launch plays a short "lights on" scene and unlocks the home. Each
   partner's otter moves in when that partner installs; the other can already decorate.
4. **Build-the-Raft checklist for two.** A shared onboarding card shows both partners' setup steps (installed,
   otter named, nudges allowed, first wave sent) as two rows of planks. Each completed pair of planks earns a small
   Shell reward; finishing all gives a Pearl. It informs without pressuring: a missing step shows as "whenever".
5. **Tide Router (one delivery, never two).** Platform rule: if your partner is in the app, a moment arrives as an
   otter toast with sound; if not, as a push; if push is off, in the inbox with a badge dot. Presence comes from the
   Raft's Durable Object plus explicit "going under" messages on backgrounding.
6. **Sealed bottles (lock-screen privacy).** Any sender can mark a note, gift or game invite as sealed. The push
   says only that a bottle washed up; the content appears in-app with an uncork animation. Surprise features use
   this by default so the lock screen never spoils them.
7. **A badge that means "someone is waiting for you".** The icon number counts only things from the partner (their
   move, an unread note, an answered question). It is set by push while the app is closed and cleared on open.
   Android shows the same count as a dot on the Home tab.
8. **Quiet tides and a nudge budget.** Each partner sets quiet hours and a daily cap. The sender sees a kind
   status ("Their tide is out; this lands at 7:30"), not the partner's activity. Held items arrive as one morning
   "tide report" instead of a burst.
9. **Float together (wake-lock calm session).** A synced breathing or wind-down exercise keeps both screens awake,
   paced from server time so two phones in one room move as one. Solo mode pairs you with your partner's saved
   pacing from their last session.
10. **Half and half photos.** Each partner takes one photo through the camera input when prompted by the same
    daily theme. The halves stay private documents until both exist, then join into one framed memory. Compression
    to the blob limit happens on the phone. If one half never comes, the other can be released solo after a day.
11. **Share to the Raft / Paste to the Raft.** On Android, sharing a link, text or photo from any app lands in a
    "Where should this go?" sheet (date ideas, wish list, memories). On iOS the same sheet opens from a Paste button
    that reads the clipboard on tap.
12. **Bottles at sea (visible outbox).** Things done offline (a list item, a journal line, an async move) bob in a
    small "at sea" tray and wash ashore when the connection returns. A move that lost a compare-and-set race gets a
    gentle "the tide moved the board, look again" instead of an error.
13. **Heartbeat taps.** Tap a rhythm on your otter's paw; your partner's phone replays it as a vibration pattern on
    Android and as a pulsing ring with a soft synthesized thump on iOS. Sent live over the channel when both are
    present, or stored as a tiny document to replay later.
14. **Partner chime.** Each partner composes a three-to-five-note motif in a tiny step sequencer. It plays, in-app
    only, on the other phone when they surface or send a wave, mixed politely under any music and silent when the
    phone is on silent.
15. **Tabletop mode.** For same-room play, lay one phone flat: the far player's half of the board and their
    controls are rotated 180 degrees with CSS, and the screen stays awake. No orientation lock needed.
16. **Tilt the raft.** A Live-kit balancing mini-game where each phone's tilt steers one axis of a shared raft.
    Motion permission is asked from a tap on iOS; touch sliders are the fallback and the solo mode uses one phone
    for both axes.
17. **Fresh paint, together.** When a new version is ready, it is applied only when neither partner is in a live
    session. The Durable Object tracks both app versions; if one phone is behind a required protocol version the
    other sees "waiting for a quick refresh on their side" with nothing broken in solo features.
18. **Same-day Pearls across time zones.** "Both did it today" uses each partner's local day and shows the shared
    window when their days overlap, so long-distance couples are never penalised by midnight.
19. **Quick dock and long-press shortcuts.** Four deep-linked actions (send a wave, today's question, shared lists,
    my turn) appear as Android icon shortcuts and as a thumb-reach dock on the home screen for everyone.
20. **Tide pool (storage health for two).** A settings page shows whether storage is protected, how much is cached,
    last sync, and an "export our Raft" file through the share sheet. Because both phones hold a synced copy, the
    page can truthfully say "your partner's phone has everything too".

---

## Open questions for real-device testing

1. iOS 26.x installed app: actual `safe-area-inset-*` and height values with `default` versus `black-translucent`.
2. Declarative push: placement of `app_badge`, behaviour of `tag`, and `navigate` into a cold-started app.
3. Classic push on current iOS: does `openWindow(deepLink)` still land on the root?
4. Does a manifest with a per-invite `start_url` survive Add to Home Screen on iOS 26?
5. iOS switch-based haptic: does it still fire from script on the current point release?
6. `navigator.audioSession.type = 'ambient'` with WebAudio in an installed app.
7. Does iOS 26 open in-scope links from Messages in the installed app?
8. WebCrypto CPU cost of one encrypted push on the Workers plan in use.
9. Android: notification permission flow for a WebAPK on Android 13+ and Chrome 155+.

---

## Sources

Install and iOS 26
- https://webkit.org/blog/17333/webkit-features-in-safari-26-0/
- https://www.macrumors.com/2025/06/18/safari-changes-on-ios-26/
- https://heise.de/-10749652
- https://documentation.onesignal.com/docs/en/web-push-for-ios
- https://developer.apple.com/forums/thread/793367
- https://web.dev/articles/install-criteria
- https://developer.chrome.com/blog/update-install-criteria
- https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_Installable
- https://www.macrumors.com/2024/03/01/apple-walks-back-decision-to-disable-eu-web-apps/
- https://firt.dev/notes/pwa-ios/

Web Push and Declarative Web Push
- https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/
- https://webkit.org/blog/16535/meet-declarative-web-push/
- https://developer.apple.com/videos/play/wwdc2025/235/
- https://www.w3.org/TR/push-api/
- https://bugs.webkit.org/show_bug.cgi?id=319860
- https://bugs.webkit.org/show_bug.cgi?id=319865
- https://bugs.webkit.org/show_bug.cgi?id=273063
- https://bugs.webkit.org/show_bug.cgi?id=263687
- https://bugs.webkit.org/show_bug.cgi?id=259212
- https://bugs.webkit.org/show_bug.cgi?id=252544
- https://developer.apple.com/forums/thread/728796
- https://developer.apple.com/forums/thread/727372
- https://developer.apple.com/forums/thread/848080
- https://dev.to/progressier/how-to-fix-ios-push-subscriptions-being-terminated-after-3-notifications-39a7
- https://meta.discourse.org/t/ios-notifications-can-lose-permission-to-push-if-the-user-is-currently-active/290225
- https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers
- https://http.dev/web-push
- https://dev.to/devino/your-push-notification-is-4097-bytes-now-what-59bf
- https://developer.chrome.com/blog/notification-prompts-android
- https://blog.google/chromium/automatic-notification-permission/

Sending push from a Worker
- https://dev.to/mfauveau/waking-a-dead-service-worker-with-web-push-from-a-cloudflare-worker-1jnm
- https://github.com/draphy/pushforge
- https://github.com/ryoppippi/web-push-neo
- https://www.npmjs.com/package/@block65/webcrypto-web-push
- https://npmjs.com/package/webpush-webcrypto
- https://github.com/web-push-libs/web-push
- RFC 8291, RFC 8292, RFC 8188 (IETF)

Badging
- https://webkit.org/blog/14112/badging-for-home-screen-web-apps/
- https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/How_to/Display_badge_on_app_icon
- https://developer.chrome.com/docs/capabilities/web-apis/badging-api
- https://www.w3.org/TR/badging/

Background sync
- https://caniuse.com/wf-periodic-background-sync
- https://developer.apple.com/forums/thread/694805
- https://www.magicbell.com/blog/pwa-ios-limitations-safari-support-complete-guide
- https://habr.com/en/articles/989862

Storage
- https://webkit.org/blog/14403/updates-to-storage-policy/
- https://developer.mozilla.org/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria
- https://web.dev/articles/persistent-storage
- https://developer.apple.com/forums/thread/710157
- https://bugs.webkit.org/show_bug.cgi?id=237350
- https://developer.chrome.com/docs/web-platform/storage-buckets

Camera
- https://bugs.webkit.org/show_bug.cgi?id=215884
- https://bugs.webkit.org/show_bug.cgi?id=185448
- https://bugs.webkit.org/show_bug.cgi?id=252465
- https://developer.apple.com/forums/thread/788518

Share
- https://caniuse.com/mdn-manifests_webapp_share_target
- https://bugs.webkit.org/show_bug.cgi?id=194593
- https://web.dev/articles/web-share
- https://caniuse.com/web-share

Haptics
- https://caniuse.com/mdn-api_navigator_vibrate
- https://www.npmjs.com/package/ios-haptics
- https://bugs.webkit.org/show_bug.cgi?id=285120
- https://github.com/ionic-team/ionic-framework/issues/29942
- https://azukiazusa.dev/blog/ios-safari-web-haptics.md

Wake lock
- https://developer.apple.com/documentation/safari-release-notes/safari-18_4-release-notes
- https://bugs.webkit.org/show_bug.cgi?id=254545
- https://caniuse.com/wake-lock

Audio
- https://bugs.webkit.org/show_bug.cgi?id=237322
- https://bugs.webkit.org/show_bug.cgi?id=273511
- https://github.com/swevans/unmute
- https://github.com/feross/unmute-ios-audio

Viewport and safe areas
- https://bugs.webkit.org/show_bug.cgi?id=313800
- https://bugs.webkit.org/show_bug.cgi?id=301994
- https://bugs.webkit.org/show_bug.cgi?id=306465
- https://bugs.webkit.org/show_bug.cgi?id=300965
- https://bugs.webkit.org/show_bug.cgi?id=254868
- https://developer.apple.com/forums/thread/803987
- https://developer.apple.com/forums/thread/800125

Orientation
- https://caniuse.com/screen-orientation
- https://bugs.webkit.org/show_bug.cgi?id=257695
- https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest/Reference/orientation

Service worker and Vite
- https://vite-pwa-org.netlify.app/guide/inject-manifest
- https://vite-pwa-org.netlify.app/guide/auto-update
- https://vite-pwa-org.netlify.app/guide/service-worker-strategies-and-behaviors
- https://vite-pwa-org.netlify.app/guide/faq

Icons, splash, shortcuts
- https://web.dev/learn/pwa/enhancements
- https://developer.apple.com/forums/thread/733490
- https://bugs.webkit.org/show_bug.cgi?id=280262
- https://developer.mozilla.org/en-US/docs/Web/Manifest/shortcuts
- https://web-platform-dx.github.io/web-features-explorer/features/app-shortcuts
