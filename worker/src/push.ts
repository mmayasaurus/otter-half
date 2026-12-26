// Mounts the Worker half of meta-push: the logic it is handed, the host RaftRoom gives it, and the four routes.
// The one place where the Worker imports kit code. The decision whether a phone may ring has to be made while that phone
// sleeps, and by the same routing table the app uses; a second copy here would drift. Everything imported is pure
// TypeScript without '@/' paths.
import type { Context, Hono } from 'hono';
import { DEFAULT_PREFS } from '../../src/kits/meta-notify/config';
import { digestPlan, route } from '../../src/kits/meta-notify/logic/routing';
import { dayKeyAt, nextTimeOfDay } from '../../src/kits/meta-notify/logic/time';
import { SEALED_LINES } from '../../src/kits/meta-notify/nudgeStrings';
import { pick } from '../../src/kits/meta-voice/text';
import {
  PushDispatcher, PushStore, d1Subs, deleteSubscription, keyAnswer, putSubscription, readVapid, sendPushDetailed,
} from '../../src/kits/meta-push/server';
import type { Answer, NotifyLogic, PushHost, VapidKeys } from '../../src/kits/meta-push/server';
import type { AppEnv } from './env';

const logic: NotifyLogic = {
  route, digestPlan, dayKeyAt, nextTimeOfDay,
  sealedLine: (id) => pick(SEALED_LINES, id),
  defaultPrefs: DEFAULT_PREFS,
};

/** What only the Durable Object knows. */
export type RaftSide = Pick<PushHost, 'getDoc' | 'listDocs' | 'isForeground' | 'requestAlarm'>;
export interface PushRaft { spaceId: string; members: { id: string; name: string }[] }

/** `keys` as readVapid() found them: without a pair that works the dispatcher never sends. */
export function pushDispatcher(env: AppEnv, keys: VapidKeys | null, sql: SqlStorage, raft: PushRaft, side: RaftSide): PushDispatcher {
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

/**
 * The rows go with the phone and with the Raft: every place that deletes from `devices` calls this. `also` runs in the
 * same transaction. With the devices deleted there, a registration that is still on its way finds either both or
 * neither, so it cannot leave a row behind. A server that never had push may not have the table either. Then there is
 * nothing to drop, and signing out must not fail over it.
 */
export async function dropPush(db: D1Database, by: 'device_id' | 'space_id', ids: string[], also: D1PreparedStatement[] = []): Promise<void> {
  const drop = db.prepare(`DELETE FROM push_subscriptions WHERE ${by} = ?`);
  const all = [...ids.map((id) => drop.bind(id)), ...also];
  if (all.length === 0) return;
  try {
    await db.batch(all);
  } catch (err) {
    if (!/no such table: push_subscriptions/i.test(String(err))) throw err;
    if (also.length > 0) await db.batch(also);
  }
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

  app.get('/api/push/key', async (c) => reply(keyAnswer(await readVapid(c.env))));

  app.put('/api/push/sub', async (c) => {
    const a = await tools.auth(c);
    if (!(await readVapid(c.env))) return reply(keyAnswer(null)); // nothing is kept for a server that cannot ring
    await tools.limit(c, a.device);
    const res = await putSubscription(idOf(a), await tools.readJson(c), { subs: d1Subs(c.env.DB), now: Date.now(), newId: () => crypto.randomUUID() });
    if (res.status === 200) await changed(c, a);
    return reply(res);
  });

  app.delete('/api/push/sub', async (c) => {
    const a = await tools.auth(c);
    if (!(await readVapid(c.env))) {
      await dropPush(c.env.DB, 'device_id', [a.device]);
      return reply({ status: 204 });
    }
    const res = await deleteSubscription(idOf(a), { subs: d1Subs(c.env.DB) });
    await changed(c, a);
    return reply(res);
  });

  app.get('/api/push/debug', async (c) => {
    const a = await tools.auth(c);
    return new Response(await tools.raft(c, a.spaceId).pushLog(a.memberId), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
  });
}
