# meta-push: mounting the Worker half, two SDK exports, one service-worker line

From the owner of `src/kits/meta-push`. Everything push does on the server is written and tested in
`src/kits/meta-push/server/` (pure TypeScript, web standards, no packages, no `@/` paths). It needs a home in
`worker/`, two small exports from `@/core/sdk`, and one line in `public/sw.js`. Until then the app behaves as with
push switched off: `pushState()` is `unsupported`, nothing is offered, everything lands in the inbox.

The patch below is not a sketch. It was applied to a scratch copy of `worker/` (as of 2026-12-25), type-checked with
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

Copy `src/kits/meta-push/server/push_subscriptions.sql` to `worker/migrations/` under the next free number. The tables
inside the Durable Object (`push_*`) create themselves.

### 1.3 New file `worker/src/push.ts`

```ts
// Mounts the Worker half of meta-push: the logic it is handed, the host RaftRoom gives it, and the four routes' glue.
import { DEFAULT_PREFS } from '../../src/kits/meta-notify/config';
import { digestPlan, route } from '../../src/kits/meta-notify/logic/routing';
import { dayKeyAt, nextTimeOfDay } from '../../src/kits/meta-notify/logic/time';
import { SEALED_LINES } from '../../src/kits/meta-notify/nudgeStrings';
import { pick } from '../../src/kits/meta-voice/text';
import { PushDispatcher, PushStore, d1Subs, readVapid, sendPushDetailed } from '../../src/kits/meta-push/server';
import type { NotifyLogic, PushHost } from '../../src/kits/meta-push/server';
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
```

### 1.4 Changes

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
@@ -59,6 +61,9 @@
   t: number;
   /** last presence update */
   u: number;
+  /** looking at the app right now, and when it last said so (never shown to the partner) */
+  fg?: boolean;
+  fgAt?: number;
   /** swept as stale: ignore for presence */
   dead?: boolean;
 }
@@ -112,6 +117,9 @@
   private tombFloor = 0;
   private lastPrune = 0;
   private schemaReady = false;
+  private push: PushDispatcher | null = null;
+  private pushRaft: PushRaft | null = null;
+  private arming: Promise<void> = Promise.resolve();
 
   constructor(ctx: DurableObjectState, env: AppEnv) {
     super(ctx, env);
@@ -119,6 +127,8 @@
     this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
     void this.ctx.blockConcurrencyWhile(async () => {
       this.ensureSchema();
+      const raft = await this.ctx.storage.get<PushRaft>('push');
+      if (raft) this.startPush(raft);
     });
   }
 
@@ -323,6 +333,9 @@
     }
     rows.sort((a, b) => a.seq - b.seq);
     this.broadcastRows(rows, origin);
+    this.pushHook(() => {
+      for (const row of rows) this.push?.onDocChange(row.coll, row.id, row.deleted ? null : JSON.parse(row.data ?? 'null'));
+    });
     this.maybePrune(now);
     return { ok: true, seq, docs: viewRows(rows, member) };
   }
@@ -426,6 +439,64 @@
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
 
@@ -446,6 +517,7 @@
   /** The Raft was deleted: disconnect everyone and erase every document. */
   async destroy(): Promise<void> {
     for (const ws of this.ctx.getWebSockets()) this.goodbye(ws);
+    this.push = null;
     await this.ctx.storage.deleteAlarm();
     await this.ctx.storage.deleteAll();
     this.schemaReady = false;
@@ -532,7 +604,7 @@
     }
 
     this.broadcastPresence(member, null);
-    if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(now + SWEEP_EVERY);
+    await this.wakeAt(now + SWEEP_EVERY);
     return new Response(null, { status: 101, webSocket: client });
   }
 
@@ -597,6 +669,13 @@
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
@@ -661,7 +740,8 @@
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
@@ -17,6 +17,9 @@
 import { Hono, type Context } from 'hono';
 import { LIMITS, isValidBlobId, isValidName, type ErrorCode } from '../../src/core/sdk/protocol';
 import type { Json } from '../../src/core/sdk/types';
+import {
+  d1Subs, deleteSubscription, keyAnswer, putSubscription, readVapid, type Answer,
+} from '../../src/kits/meta-push/server';
 import type { AppEnv } from './env';
 import {
   cleanColor, cleanMember, cleanName, cleanOtter, cleanSpaceName, formatCode, isAllowedOrigin, isDeviceToken,
@@ -267,6 +270,13 @@
     .bind(memberId, MAX_DEVICES_PER_MEMBER);
 }
 
+/** Push rows of phones that trimDevices() has just signed out. */
+function trimPush(db: D1Database, memberId: string): D1PreparedStatement {
+  return db
+    .prepare('DELETE FROM push_subscriptions WHERE member_id = ?1 AND device_id NOT IN (SELECT token_hash FROM devices WHERE member_id = ?1)')
+    .bind(memberId);
+}
+
 async function createCode(c: Ctx, kind: 'invite' | 'link', a: Auth, ttl: number): Promise<{ code: string; expiresAt: number }> {
   const now = Date.now();
   const code = randomCode();
@@ -406,7 +416,7 @@
   const link = await consumeCode(c, 'link', body.code);
   const now = Date.now();
   const device = await insertDevice(c.env.DB, link.member_id, link.space_id, now);
-  await c.env.DB.batch([device.statement, trimDevices(c.env.DB, link.member_id)]);
+  await c.env.DB.batch([device.statement, trimDevices(c.env.DB, link.member_id), trimPush(c.env.DB, link.member_id)]);
   const space = await loadSpace(c.env.DB, link.space_id);
   return json({ token: device.token, space, me: space.members.find((m) => m.id === link.member_id), now: Date.now() }, 201);
 });
@@ -414,7 +424,10 @@
 /** Sign this device out: its token stops working and its sockets are closed. */
 app.delete('/api/devices/current', async (c) => {
   const a = await auth(c);
-  await c.env.DB.prepare('DELETE FROM devices WHERE token_hash = ?').bind(a.device).run();
+  await c.env.DB.batch([
+    c.env.DB.prepare('DELETE FROM devices WHERE token_hash = ?').bind(a.device),
+    c.env.DB.prepare('DELETE FROM push_subscriptions WHERE device_id = ?').bind(a.device),
+  ]);
   c.executionCtx.waitUntil(raft(c, a.spaceId).dropDevice(a.device));
   return json({ ok: true });
 });
@@ -482,12 +495,47 @@
     c.env.DB.prepare('DELETE FROM blobs WHERE space_id = ?').bind(a.spaceId),
     c.env.DB.prepare('DELETE FROM codes WHERE space_id = ?').bind(a.spaceId),
     c.env.DB.prepare('DELETE FROM devices WHERE space_id = ?').bind(a.spaceId),
+    c.env.DB.prepare('DELETE FROM push_subscriptions WHERE space_id = ?').bind(a.spaceId),
     c.env.DB.prepare('DELETE FROM members WHERE space_id = ?').bind(a.spaceId),
     c.env.DB.prepare('DELETE FROM spaces WHERE id = ?').bind(a.spaceId),
   ]);
   return json({ ok: true });
 });
 
+// ---- Web push -------------------------------------------------------------------------------------------
+
+const answer = (a: Answer): Response =>
+  a.body ? Response.json(a.body, { status: a.status, headers: a.headers }) : new Response(null, { status: a.status, headers: a.headers });
+
+app.get('/api/push/key', (c) => answer(keyAnswer(readVapid(c.env))));
+
+app.put('/api/push/sub', async (c) => {
+  const a = await auth(c);
+  await rateLimit(c, 'push', a.device, 60, HOUR);
+  const caller = { spaceId: a.spaceId, memberId: a.memberId, deviceId: a.device };
+  const res = await putSubscription(caller, await readJson(c), { subs: d1Subs(c.env.DB), now: Date.now(), newId: () => crypto.randomUUID() });
+  if (res.status === 200) await pushChanged(c, a);
+  return answer(res);
+});
+
+app.delete('/api/push/sub', async (c) => {
+  const a = await auth(c);
+  const res = await deleteSubscription({ spaceId: a.spaceId, memberId: a.memberId, deviceId: a.device }, { subs: d1Subs(c.env.DB) });
+  await pushChanged(c, a);
+  return answer(res);
+});
+
+app.get('/api/push/debug', async (c) => {
+  const a = await auth(c);
+  return jsonText(await raft(c, a.spaceId).pushLog(a.memberId));
+});
+
+/** Names travel along because bundle lines mention the partner. */
+async function pushChanged(c: Ctx, a: Auth): Promise<void> {
+  const { members } = await loadSpace(c.env.DB, a.spaceId);
+  await raft(c, a.spaceId).pushChanged({ spaceId: a.spaceId, members: members.map(({ id, name }) => ({ id, name })) }, a.memberId);
+}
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
- Rows in `push_subscriptions` go with their device (sign-out, the 12-device limit) and with the Raft. If a member can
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

- The patch of 1.4 still applies to today's `worker/src` (only line offsets), type-checks, and ran end to end again under
  `wrangler dev` with the current kits. Section 3 (the service worker and the status-bar icon) is done; thank you.
- `src/kits/meta-push`, `meta-notify` and `meta-voice` can be taken as they are when the lead decides. What is asked of the
  lead: a yes or no to mounting it, and on yes the four settings of 1.1, of which `VAPID_PRIVATE_JWK` is a secret.
- Until then the Locker says "Notifications are not part of this Raft yet" where the server answers that it has no push.

---

## Answer (shell)

Section 3 is done: `public/push-sw.js` is a byte-for-byte copy of the kit's file, loaded by `public/sw.js`, and
`public/icons/badge-96.png` exists. Copy the file again whenever the kit's one changes. The rest is for the lead.
