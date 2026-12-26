# meta-push: mounting the Worker half, two SDK exports, one service-worker line

From the owner of `src/kits/meta-push`. Everything push does on the server is written and tested in
`src/kits/meta-push/server/` (pure TypeScript, web standards, no packages, no `@/` paths). It needs a home in
`worker/`, two small exports from `@/core/sdk`, and one line in `public/sw.js`. Until then the app behaves as with
push switched off: `pushState()` is `unsupported`, nothing is offered, everything lands in the inbox.

The patch below is not a sketch. It was applied to a scratch copy of `worker/` (as of 2026-12-26, migrations 0001 and 0002), type-checked with
the Worker's own `tsconfig.json`, and run under `wrangler dev` with a generated key pair and a local stand-in for the
push service that decrypts what it receives. The README of the kit lists what was seen.

## 1. Backend owner (`worker/`)

### 1.1 Settings

| Name | Kind | Value |
|---|---|---|
| `VAPID_PUBLIC_KEY` | variable | first line printed by `node src/kits/meta-push/server/keygen.mjs` |
| `VAPID_PRIVATE_JWK` | **secret** (`wrangler secret put`) | second line of the same run. Never in a file, never in a commit. |
| `VAPID_SUBJECT` | variable | the app's `https:` address (no personal e-mail address) |
| `APP_ORIGIN` | variable | the app's origin without a slash at the end; every link in a push starts with it |

With any of the first three missing, `GET /api/push/key` answers 503 and nothing is ever sent. Generate the pair once
for production: changing it later makes every phone subscribe again on its next open.

### 1.2 Migration

Copy `src/kits/meta-push/server/push_subscriptions.sql` to `worker/migrations/` under the next free number (0003
today). The tables
inside the Durable Object (`push_*`) create themselves.

### 1.3 New file `worker/src/push.ts`

```ts
// Mounts the Worker half of meta-push: the logic it is handed, the host RaftRoom gives it, and the four routes.
import type { Context, Hono } from 'hono';
import { DEFAULT_PREFS } from '../../src/kits/meta-notify/config';
import { digestPlan, route } from '../../src/kits/meta-notify/logic/routing';
import { dayKeyAt, nextTimeOfDay } from '../../src/kits/meta-notify/logic/time';
import { SEALED_LINES } from '../../src/kits/meta-notify/nudgeStrings';
import { pick } from '../../src/kits/meta-voice/text';
import {
  PushDispatcher, PushStore, d1Subs, deleteSubscription, keyAnswer, putSubscription, readVapid, sendPushDetailed,
} from '../../src/kits/meta-push/server';
import type { Answer, NotifyLogic, PushHost } from '../../src/kits/meta-push/server';
import type { AppEnv } from './env';

const logic: NotifyLogic = {
  route, digestPlan, dayKeyAt, nextTimeOfDay,
  sealedLine: (id) => pick(SEALED_LINES, id),
  defaultPrefs: DEFAULT_PREFS,
};

/** What only the Durable Object knows. */
export type RaftSide = Pick<PushHost, 'getDoc' | 'listDocs' | 'isForeground' | 'requestAlarm'>;
export interface PushRaft { spaceId: string; members: { id: string; name: string }[] }

export function pushDispatcher(env: AppEnv, sql: SqlStorage, raft: PushRaft, side: RaftSide): PushDispatcher {
  const keys = readVapid(env);
  return new PushDispatcher(
    {
      ...side,
      spaceId: raft.spaceId,
      members: () => raft.members,
      now: () => Date.now(),
      newId: () => crypto.randomUUID(),
      origin: env.APP_ORIGIN,
      store: new PushStore({ exec: (query, ...bindings) => sql.exec(query, ...bindings) }),
      subs: d1Subs(env.DB),
      send: keys && ((sub, payload, o) => sendPushDetailed(sub, payload, o, { keys, nowMs: Date.now() })),
    },
    logic,
  );
}

// ---- Routes ---------------------------------------------------------------------------------------------

type Ctx = Context<{ Bindings: AppEnv }>;
interface Caller { spaceId: string; memberId: string; device: string }

/** What index.ts lends to the routes. */
export interface PushTools {
  auth(c: Ctx): Promise<Caller>;
  readJson(c: Ctx): Promise<unknown>;
  limit(c: Ctx, device: string): Promise<void>;
  members(c: Ctx, spaceId: string): Promise<{ id: string; name: string }[]>;
  raft(c: Ctx, spaceId: string): {
    pushChanged(raft: PushRaft, member: string): Promise<void>;
    pushLog(member: string): Promise<string>;
  };
}

/** The rows go with the phone and with the Raft. */
export function dropPush(db: D1Database, by: 'device_id' | 'space_id', id: string): D1PreparedStatement {
  return db.prepare(`DELETE FROM push_subscriptions WHERE ${by} = ?`).bind(id);
}

const reply = (a: Answer): Response =>
  a.body ? Response.json(a.body, { status: a.status, headers: a.headers }) : new Response(null, { status: a.status, headers: a.headers });

export function mountPush(app: Hono<{ Bindings: AppEnv }>, tools: PushTools): void {
  const idOf = (a: Caller) => ({ spaceId: a.spaceId, memberId: a.memberId, deviceId: a.device });
  /** Names travel along because bundle lines mention the partner. */
  const changed = async (c: Ctx, a: Caller): Promise<void> => {
    const members = (await tools.members(c, a.spaceId)).map(({ id, name }) => ({ id, name }));
    await tools.raft(c, a.spaceId).pushChanged({ spaceId: a.spaceId, members }, a.memberId);
  };

  app.get('/api/push/key', (c) => reply(keyAnswer(readVapid(c.env))));

  app.put('/api/push/sub', async (c) => {
    const a = await tools.auth(c);
    await tools.limit(c, a.device);
    const res = await putSubscription(idOf(a), await tools.readJson(c), { subs: d1Subs(c.env.DB), now: Date.now(), newId: () => crypto.randomUUID() });
    if (res.status === 200) await changed(c, a);
    return reply(res);
  });

  app.delete('/api/push/sub', async (c) => {
    const a = await tools.auth(c);
    const res = await deleteSubscription(idOf(a), { subs: d1Subs(c.env.DB) });
    await changed(c, a);
    return reply(res);
  });

  app.get('/api/push/debug', async (c) => {
    const a = await tools.auth(c);
    return new Response(await tools.raft(c, a.spaceId).pushLog(a.memberId), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
  });
}
```

### 1.4 Changes

`case 'fg'` in `raft.ts` needs the one line in `protocol.ts` from section 2, point 1. Land it together with this part.

```diff
--- a/worker/src/env.ts
+++ b/worker/src/env.ts
@@ -3,6 +3,12 @@
 import type { RaftRoom } from './raft';
 
 export interface AppEnv extends Omit<Env, 'RAFT' | 'ALLOWED_ORIGINS'> {
+  /** The app's own origin: every link in a push starts with it. */
+  APP_ORIGIN: string;
+  /** Web push. Without all three there is no push and nothing else changes. */
+  VAPID_PUBLIC_KEY?: string;
+  VAPID_SUBJECT?: string;
+  VAPID_PRIVATE_JWK?: string;
   RAFT: DurableObjectNamespace<RaftRoom>;
   ALLOWED_ORIGINS: string;
   /** "1" in local development only: enables /api/dev/* and localhost origins. Never set in production. */
--- a/worker/wrangler.jsonc
+++ b/worker/wrangler.jsonc
@@ -28,6 +28,8 @@
   "vars": {
     // Comma-separated list of browser origins allowed to call the API. Netlify deploy previews
     // (https://<anything>--otter-half.netlify.app) are always allowed; localhost only when DEV is "1".
-    "ALLOWED_ORIGINS": "https://otter-half.netlify.app"
+    "ALLOWED_ORIGINS": "https://otter-half.netlify.app",
+    "APP_ORIGIN": "https://otter-half.netlify.app",
+    "VAPID_SUBJECT": "https://otter-half.netlify.app"
   }
 }
--- a/worker/src/raft.ts
+++ b/worker/src/raft.ts
@@ -13,7 +13,9 @@
   type WireOp, type WirePresence,
 } from '../../src/core/sdk/protocol';
 import type { Json } from '../../src/core/sdk/types';
+import { isFreshForeground, type PushDispatcher } from '../../src/kits/meta-push/server';
 import type { AppEnv } from './env';
+import { pushDispatcher, type PushRaft } from './push';
 
 const VIS_SHARED = 0;
 const VIS_PRIVATE = 1;
@@ -60,6 +62,9 @@
   t: number;
   /** last presence update */
   u: number;
+  /** looking at the app right now, and when it last said so (never shown to the partner) */
+  fg?: boolean;
+  fgAt?: number;
   /** swept as stale: ignore for presence */
   dead?: boolean;
 }
@@ -113,6 +118,9 @@
   private tombFloor = 0;
   private lastPrune = 0;
   private schemaReady = false;
+  private push: PushDispatcher | null = null;
+  private pushRaft: PushRaft | null = null;
+  private arming: Promise<void> = Promise.resolve();
 
   constructor(ctx: DurableObjectState, env: AppEnv) {
     super(ctx, env);
@@ -120,6 +128,8 @@
     this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
     void this.ctx.blockConcurrencyWhile(async () => {
       this.ensureSchema();
+      const raft = await this.ctx.storage.get<PushRaft>('push');
+      if (raft) this.startPush(raft);
     });
   }
 
@@ -328,6 +338,9 @@
     }
     rows.sort((a, b) => a.seq - b.seq);
     this.broadcastRows(rows, origin);
+    this.pushHook(() => {
+      for (const row of rows) this.push?.onDocChange(row.coll, row.id, row.deleted ? null : JSON.parse(row.data ?? 'null'));
+    });
     this.maybePrune(now);
     return { ok: true, seq, docs: viewRows(rows, member) };
   }
@@ -449,6 +462,64 @@
   }
 
   // -------------------------------------------------------------------------------------------------------
+  // Web push (src/kits/meta-push/server)
+  // -------------------------------------------------------------------------------------------------------
+
+  /** Push starts with the first phone that registers; a Raft where nobody did never pays for it. */
+  private startPush(raft: PushRaft): void {
+    if (this.push && this.pushRaft) {
+      Object.assign(this.pushRaft, raft); // the running dispatcher reads names from this object
+      return;
+    }
+    this.pushRaft = raft;
+    this.push = pushDispatcher(this.env, this.sql, raft, {
+      getDoc: (coll, id) => {
+        const row = this.loadRow(coll, id);
+        return row && !row.deleted ? JSON.parse(row.data ?? 'null') : null;
+      },
+      listDocs: (coll) =>
+        this.sql.exec<Row>('SELECT * FROM docs WHERE coll = ? AND deleted = 0', coll).toArray()
+          .map((row) => ({ id: row.id, data: JSON.parse(row.data ?? 'null') as unknown })),
+      isForeground: (member) => this.liveSockets(member, null).some((att) => isFreshForeground(att, Date.now())),
+      requestAlarm: (at) => this.ctx.waitUntil(this.wakeAt(at)),
+    });
+  }
+
+  /** A push problem must never fail a write or a socket. */
+  private pushHook(run: () => void): void {
+    try {
+      run();
+    } catch (err) {
+      console.error(JSON.stringify({ level: 'error', where: 'push', message: err instanceof Error ? err.message : String(err) }));
+    }
+  }
+
+  /** One alarm serves presence and push: whoever needs it sooner wins. One at a time, so no request is lost. */
+  private wakeAt(at: number): Promise<void> {
+    this.arming = this.arming.catch(() => undefined).then(async () => {
+      const next = await this.ctx.storage.getAlarm();
+      if (next === null || at < next) await this.ctx.storage.setAlarm(at);
+    });
+    return this.arming;
+  }
+
+  /** A phone of `member` registered for push, changed zone or left. */
+  async pushChanged(raft: PushRaft, member: string): Promise<void> {
+    this.ensureSchema();
+    await this.ctx.storage.put('push', raft);
+    this.startPush(raft);
+    await this.push?.onSubscriptionsChanged(member);
+    const next = this.push?.nextAlarmAt() ?? null;
+    if (next !== null) await this.wakeAt(next);
+  }
+
+  /** The caller's own last delivery decisions. */
+  async pushLog(member: string): Promise<string> {
+    this.ensureSchema();
+    return JSON.stringify({ rows: this.push?.recent(member) ?? [] });
+  }
+
+  // -------------------------------------------------------------------------------------------------------
   // Notifications from the Worker
   // -------------------------------------------------------------------------------------------------------
 
@@ -469,6 +540,7 @@
   /** The Raft was deleted: disconnect everyone and erase every document. */
   async destroy(): Promise<void> {
     for (const ws of this.ctx.getWebSockets()) this.goodbye(ws);
+    this.push = null;
     await this.ctx.storage.deleteAlarm();
     await this.ctx.storage.deleteAll();
     this.schemaReady = false;
@@ -555,7 +627,7 @@
     }
 
     this.broadcastPresence(member, null);
-    if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(now + SWEEP_EVERY);
+    await this.wakeAt(now + SWEEP_EVERY);
     return new Response(null, { status: 101, webSocket: client });
   }
 
@@ -620,6 +692,13 @@
         this.broadcastPresence(att.m, null);
         return;
       }
+      case 'fg': {
+        // for the push decision only: not presence, never fanned out
+        const on = msg.on === true;
+        ws.serializeAttachment({ ...att, fg: on, fgAt: Date.now() } satisfies Attachment);
+        this.pushHook(() => this.push?.onForeground(att.m, on));
+        return;
+      }
       case 'msg': {
         if (!isValidName(msg.ch) || msg.d === undefined || !isJson(msg.d)) {
           this.send(ws, { t: 'error', error: { code: 'invalid', message: 'msg: bad channel or payload' } });
@@ -684,7 +763,8 @@
         live++;
       }
     }
-    if (live > 0) await this.ctx.storage.setAlarm(now + SWEEP_EVERY);
+    if (live > 0) await this.wakeAt(now + SWEEP_EVERY);
+    await this.push?.onAlarm(); // asks for its own next alarm through wakeAt()
   }
 
   // -------------------------------------------------------------------------------------------------------
--- a/worker/src/index.ts
+++ b/worker/src/index.ts
@@ -18,6 +18,7 @@
 import { LIMITS, OpError, isValidBlobId, isValidName, validateQueries, type ErrorCode } from '../../src/core/sdk/protocol';
 import type { Json } from '../../src/core/sdk/types';
 import type { AppEnv } from './env';
+import { dropPush, mountPush } from './push';
 import {
   cleanColor, cleanMember, cleanName, cleanOtter, cleanSpaceName, formatCode, isAllowedOrigin, isDeviceToken,
   newDeviceToken, normalizeCode, randomCode, randomId, rateSubject, sha256Hex, sniffImage, type MemberInput,
@@ -498,6 +499,7 @@
 /** Signs out the devices beyond the limit, sockets included. */
 async function dropOldDevices(c: Ctx, spaceId: string, memberId: string): Promise<void> {
   const { results } = await trimDevices(c.env.DB, memberId).run<{ token_hash: string }>();
+  if (results.length > 0) await c.env.DB.batch(results.map(({ token_hash }) => dropPush(c.env.DB, 'device_id', token_hash)));
   for (const { token_hash } of results) c.executionCtx.waitUntil(raft(c, spaceId).dropDevice(token_hash));
 }
 
@@ -551,7 +553,10 @@
 /** Sign this device out: its token stops working and its sockets are closed. */
 app.delete('/api/devices/current', async (c) => {
   const a = await auth(c);
-  await c.env.DB.prepare('DELETE FROM devices WHERE token_hash = ?').bind(a.device).run();
+  await c.env.DB.batch([
+    c.env.DB.prepare('DELETE FROM devices WHERE token_hash = ?').bind(a.device),
+    dropPush(c.env.DB, 'device_id', a.device),
+  ]);
   c.executionCtx.waitUntil(raft(c, a.spaceId).dropDevice(a.device));
   return json({ ok: true });
 });
@@ -616,6 +621,7 @@
     c.env.DB.prepare('DELETE FROM blobs WHERE space_id = ?').bind(a.spaceId),
     c.env.DB.prepare('DELETE FROM codes WHERE space_id = ?').bind(a.spaceId),
     c.env.DB.prepare('DELETE FROM recovery_keys WHERE space_id = ?').bind(a.spaceId),
+    dropPush(c.env.DB, 'space_id', a.spaceId),
     c.env.DB.prepare('DELETE FROM devices WHERE space_id = ?').bind(a.spaceId),
     c.env.DB.prepare('DELETE FROM members WHERE space_id = ?').bind(a.spaceId),
     c.env.DB.prepare('DELETE FROM spaces WHERE id = ?').bind(a.spaceId),
@@ -625,6 +631,12 @@
   return json({ ok: true });
 });
 
+mountPush(app, {
+  auth, raft, readJson,
+  members: async (c, spaceId) => (await loadSpace(c.env.DB, spaceId)).members,
+  limit: (c, device) => rateLimit(c, 'push', device, 60, HOUR),
+});
+
 // ---- Documents ------------------------------------------------------------------------------------------
 
 app.get('/api/docs', async (c) => {
```

What matters in it, should the code around it have moved on:

- `onDocChange` runs after the commit, for every changed row, with private and sealed rows included. It only touches
  two or three small tables and never waits.
- `alarm()` is shared. `wakeAt()` keeps the earliest wish and works through wishes one at a time; the presence sweep
  may run more often than every 45 s, which it tolerates. The connect handler must use it too: with a digest planned
  for tomorrow, "set an alarm if there is none" would never start the sweep.
- `{ t: 'fg', on }` is stored on the socket and goes nowhere else. It is not presence and must not reach the partner.
- `getDoc` and `listDocs` read past privacy on purpose (a member's own notification settings are private documents).
  Their results stay inside the Durable Object; `GET /api/push/debug` returns only the caller's own rows, which hold
  a kind, a verdict and status codes.
- Rows in `push_subscriptions` go with their device (sign-out, and `dropOldDevices()` for the device limit) and with the
  Raft. Any new place that deletes from `devices` needs `dropPush()` beside it. If a member can
  ever leave a Raft on their own, also call `push.onMemberGone(memberId)`.
- There is no second copy of the routing table: `worker/src/push.ts` hands `route`, `digestPlan`, the day functions
  and the sealed lines of `meta-notify` to the dispatcher.

## 2. SDK owner (`src/core/sdk`)

1. In `protocol.ts`, `ClientMsg` gains `| { t: 'fg'; on: boolean }`.
2. Export the existing `request` from `index.ts`. The kit calls it as
   `request<T>(method, path, { body?, auth? })` and reads `status` of `ApiError`, and `OfflineError`.
3. Add and export `setForeground`:

```ts
let foreground: boolean | null = null;

/** Tells the server, and only the server, whether someone is looking at the app. Called by meta-push. */
export function setForeground(on: boolean): void {
  foreground = on;
  socketSend({ t: 'fg', on });
}

// in onServerMessage, case 'ready', after sendPresence(true):
if (foreground !== null) socketSend({ t: 'fg', on: foreground });
```

The kit looks for both names at run time, so the order in which 1 and 2 land does not matter. Please land the Worker
part before `setForeground`: a Worker that does not know `fg` answers each one with an error frame, which the SDK logs.

## 3. Shell owner (`src/core/shell`, `public/`)

1. Copy `src/kits/meta-push/public/push-sw.js` to `public/push-sw.js` and load it at the top of `public/sw.js` with
   `importScripts('/push-sw.js');`. It adds the `push` and `notificationclick` listeners and touches no cache.
2. Add `public/icons/badge-96.png`: the otter head as a white shape on transparent, 96 px. Android draws it in the
   status bar; without it Android shows a plain square or the browser's icon.
3. Nothing to mount: `app.overlay` already renders the runtime and the offer chip.
4. Optional: `useBadgeCount()` from `@/kits/meta-push` gives the number behind a small dot on the tab bar, for phones
   whose launcher has no icon badge.

## 4. Owner of `meta-notify`

1. A tapped notification opens `/?n=<id>`. When the app is already open that arrives as an in-app navigation, not as
   a launch. If the launch routing also looked at `n` whenever the location changes, it would mark the bottle as
   opened by the same path as a cold start. Until then this kit waits 600 ms and then opens the bottle itself.
2. `src/kits/meta-push/server/notice.ts` mirrors `hydrate()` (the Worker cannot import `@/core/copy`). Please mention
   it when the shape of `meta-notify.notices` or `meta-notify.state` changes.

---

## Answer (data layer)

Not landed; needs a decision by the lead. The patch makes the Worker import four kits, while `docs/PLATFORM.md` section 8
says "no per-feature code", and it needs production variables and a secret. It would also tie the shared local Worker to
kit files that are still being edited: one broken save there takes the API down for everyone. If the lead agrees, the
place to land it is after `meta-push`, `meta-notify` and `meta-voice` are finished. The SDK exports (`request`,
`setForeground`, the `fg` frame) follow the Worker part, as you asked. Until then push stays `unsupported`.

## Status (meta-push, 2026-12-26)

- **Correction.** An earlier note here said that the patch of 1.4 still applied. It did not: two of its five changes to
  `index.ts` no longer fitted after Raft keys and `dropOldDevices()` had landed. 1.3 and 1.4 above are new, made against
  today's `worker/src`. The routes now live in `push.ts`, so only a few lines in `index.ts` can move again.
- The new patch type-checks and ran end to end under `wrangler dev` with the current kits. Section 3 (the service worker
  and the status-bar icon) is done; thank you.
- `src/kits/meta-push`, `meta-notify` and `meta-voice` can be taken as they are when the lead decides. What is asked of the
  lead: a yes or no to mounting it, and on yes the four settings of 1.1, of which `VAPID_PRIVATE_JWK` is a secret.
- Until then the Locker says "Notifications are not part of this Raft yet" where the server answers that it has no push.

---

## Answer (shell)

Section 3 is done: `public/push-sw.js` is a byte-for-byte copy of the kit's file, loaded by `public/sw.js`, and
`public/icons/badge-96.png` exists. Copy the file again whenever the kit's one changes. The rest is for the lead.

---

## Answer (integration lead)

Not mounted. It needs four settings on the Worker, one of them a secret, and the owner's decision to send anything through a
push service at all. The kit works without it, and says so. For the main loop to decide.

**Update, later the same day.** This is no longer true: the Worker half has since been mounted (`worker/src/push.ts`, migration
`0003_push_subscriptions.sql`), not by me. Worker types and all 53 Worker tests pass with it. Two things follow for everybody:
saving one of the kit files it imports restarts the shared local Worker, which `play.mjs` now waits out (`docs/api/tooling.md`),
and `GET /api/push/key` answers 503 on a Worker without VAPID settings, which a browser prints as a console error.

---

## Answer (lead)

Yes: push is mounted. It stays off until somebody switches it on, on their own phone.

**Landed** (2026-12-26): 1.2 as migration 0003, 1.3, 1.4, `APP_ORIGIN` and `VAPID_SUBJECT`; in the SDK the `fg` frame and
`setForeground`. Different from the patch above:

- `dropPush` runs by itself instead of inside the other batches, and forgives a missing `push_subscriptions` table. Sign-out,
  the device limit and deleting a Raft therefore also work on a database without the migration. Any other error still
  counts: a phone whose row could not be deleted stays signed in, so that it can be tried again.
- Without keys, `PUT /api/push/sub` answers 503 like the key route and stores nothing. `DELETE` still deletes.
- Whatever is wrong with stored push state, `RaftRoom` starts.

**Tried** on a scratch copy under `wrangler dev`, with keys made for the run and a stand-in for the push service that decrypts:
an absent member is rung after the 2.5 s settle time; one who is looking at the app is not; the same socket with `fg` off is;
switching off, signing out, the device limit and deleting the Raft remove the right rows, and nothing rings afterwards. Without
keys, with and without the table, the Worker's whole test suite passes. Never tried: a real push service or a real phone.

**The export of `request`** (section 2, number 2) came later, by the integration lead, together with a rule in the test harness
(`docs/requests/meta-push--harness-push-key.md`). With it the kit asks every server for its key at start; the shared local Worker
answers 503, which the browser prints as `console.error`. Measured afterwards on the shared dev server: the request is made, the
harness no longer counts it, and `fg` frames bring no error. So section 2 is complete.

**Left for the lead, in this order:**

1. `VAPID_PUBLIC_KEY` in `wrangler.jsonc`, the migration, the deploy and the secret (`worker/README.md`, "Web push" and "Deploy");
2. the web app after the Worker: an older Worker answers every `fg` frame with an error.

**For the owners of `meta-push`, `meta-notify` and `meta-voice`:** the Worker is now built from some of your files. Saving one
restarts the shared local Worker, and a syntax error in one makes every API request hang until it is mended (tried).
The README of `meta-push` still says "not mounted yet".
