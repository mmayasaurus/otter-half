// Creating, joining, listing and withdrawing sessions (spec 3.3, 4.1, 4.2, 4.7, 4.13).
import { useEffect, useMemo, useRef } from 'react';
import { COLL, MAX_BANKED } from './config';
import { handoffSessionId } from './entry-codec';
import { assertSessionId, draftId, entryId, packId } from './ids';
import { noticeKey } from './notices';
import { onePhone, onePhoneCursor, useOnePhone } from './one-phone';
import { getPorts } from './ports';
import type { BatchOp, Doc, Json } from './ports';
import { asPartyError, background, ensureLoaded, lineUp, membersOf, runtime, runtimeOrNull } from './runtime';
import type { Runtime } from './runtime';
import { draftSteps } from './sealed-logic';
import { haveSession, readSession, sessionNow, sessionOf, storedSteps } from './session-docs';
import { cursorOf, listsOf, revealedStepsOf, stepsOf, stepsPatch, validateNewSession } from './session-logic';
import { PartyError } from './types';
import type {
  DeepLink, DraftDoc, ModuleId, ModuleSessions, NewSession, PartyLaunch, PartySession, PartyWaiting, SessionView, StoredSession,
} from './types';

export function sessionLink(s: { id: string; moduleId: ModuleId }): DeepLink {
  return getPorts().link(s.moduleId, `/s/${s.id}`);
}

// ---- Creating ---------------------------------------------------------------------------------------------

function toStored(init: NewSession<unknown, unknown>, newId: () => string): StoredSession {
  const s: StoredSession = {
    v: 1,
    moduleId: init.moduleId,
    mode: init.mode,
    pace: init.pace,
    reveal: init.reveal,
    setting: init.setting ?? (init.pace === 'async' ? 'apart' : 'together'),
    seed: init.seed ?? newId(),
    config: init.config,
    steps: [...init.steps],
    sealed: {},
    watched: {},
  };
  if (init.quiet) s.quiet = true;
  if (init.autoNotify === false) s.autoNotify = false;
  if (init.launch) s.launch = init.launch;
  return s;
}

export async function createSessionOn(rt: Runtime, init: NewSession<unknown, unknown>): Promise<PartySession> {
  const { ports, me, partner } = rt;
  validateNewSession(init);
  const id = assertSessionId(init.id ?? ports.newId(), membersOf(rt));
  const stored = toStored(init, ports.newId);
  if (init.pace === 'one-phone') {
    if (!partner) throw new PartyError('invalid', 'one phone needs two partners');
    return onePhone.add(id, stored, [me, partner], me, ports.now());
  }
  await ensureLoaded(rt, COLL.sessions);
  if (init.id) {
    const existing = readSession(rt, id);
    if (existing) return existing;
  }
  if (init.pace === 'async' && moduleLists(rt, init.moduleId).banked >= MAX_BANKED) throw new PartyError('bank-full');
  try {
    await ports.docs.set<StoredSession>(COLL.sessions, id, stored, init.id ? { ifRev: 0 } : undefined);
  } catch (err) {
    const known = asPartyError(err);
    if (!(known instanceof PartyError) || known.code !== 'too-late') throw known;
    // The other phone was first: join its session.
    if (!readSession(rt, id)) await ensureLoaded(rt, COLL.sessions);
  }
  const session = readSession(rt, id);
  if (!session) throw new PartyError('missing', id);
  return session;
}

export async function createSession<Cfg, Step>(init: NewSession<Cfg, Step>): Promise<PartySession<Cfg, Step>> {
  return await createSessionOn(runtime(), init) as PartySession<Cfg, Step>;
}

function moduleLists(rt: Runtime, moduleId: ModuleId) {
  const nowMs = rt.ports.now();
  const sessions = rt.ports.docs.list<StoredSession>(COLL.sessions)
    .map((d) => sessionOf(d, nowMs))
    .filter((s): s is PartySession => s !== undefined && s.moduleId === moduleId);
  return listsOf(sessions, rt.me, rt.partner);
}

/** How long the second phone gives the dealer before dealing itself. */
export const DEALER_WAIT_MS = 4000;

type Made = Omit<NewSession<unknown, unknown>, 'id' | 'launch'>;
const joining = new Map<string, Promise<PartySession>>();

export function ensureHandoffSessionOn(rt: Runtime, launch: PartyLaunch, make: () => Promise<Made>): Promise<PartySession> {
  // React may run the calling effect twice: one deal per phone, whatever happens.
  const key = `${rt.me}|${handoffSessionId(launch)}`;
  const going = joining.get(key);
  if (going) return going;
  const job = join(rt, launch, make).finally(() => joining.delete(key));
  joining.set(key, job);
  return job;
}

async function join(rt: Runtime, launch: PartyLaunch, make: () => Promise<Made>): Promise<PartySession> {
  const id = assertSessionId(handoffSessionId(launch), membersOf(rt));
  await ensureLoaded(rt, COLL.sessions);
  let existing = readSession(rt, id);
  if (existing) return existing;
  // Never deal without a line: the deck would count the cards as seen, and the session could not be created anyway.
  if (!rt.online()) {
    if (!await lineUp(rt)) throw new PartyError('offline');
    await ensureLoaded(rt, COLL.sessions);
  }
  const dealer = rt.partner === null || rt.me < rt.partner;
  if (!dealer) {
    const dealt = await waitForSession(rt, id, DEALER_WAIT_MS);
    if (dealt) return dealt;
    if (!rt.online() && !await lineUp(rt)) throw new PartyError('offline');
  }
  existing = readSession(rt, id);
  if (existing) return existing;
  return createSessionOn(rt, { ...await make(), id, launch });
}

function waitForSession(rt: Runtime, id: string, ms: number): Promise<PartySession | undefined> {
  return new Promise((resolve) => {
    let off = (): void => undefined;
    const done = (): void => { clearTimeout(timer); off(); resolve(readSession(rt, id)); };
    const timer = setTimeout(done, ms);
    off = rt.ports.docs.subscribe(COLL.sessions, () => { if (readSession(rt, id)) done(); });
  });
}

/** Both phones call this for a Moonpath stage; exactly one deals, both end up in the same session. */
export async function ensureHandoffSession<Cfg, Step>(launch: PartyLaunch,
  make: () => Promise<Omit<NewSession<Cfg, Step>, 'id' | 'launch'>>): Promise<PartySession<Cfg, Step>> {
  return await ensureHandoffSessionOn(runtime(), launch, make) as PartySession<Cfg, Step>;
}

// ---- Watching and withdrawing -----------------------------------------------------------------------------

export async function markWatchedOn(rt: Runtime, sid: string, steps?: readonly number[]): Promise<void> {
  if (onePhone.get(sid)) return onePhone.markWatched(sid, steps, rt.ports.now());
  await haveSession(rt, sid);
  const s = sessionNow(rt, sid);
  const revealed = revealedStepsOf(s);
  const seen = stepsOf(s.watched, rt.me);
  const fresh = (steps ?? revealed).filter((i) => revealed.includes(i) && !seen.includes(i));
  if (!fresh.length) return;
  await rt.ports.docs.merge(COLL.sessions, sid, { watched: stepsPatch(storedSteps(rt, sid)?.watched, rt.me, fresh, true) });
}

export async function withdrawOn(rt: Runtime, sid: string): Promise<void> {
  const { ports, me } = rt;
  if (onePhone.get(sid)) return onePhone.remove(sid);
  await haveSession(rt, sid);
  const s = sessionNow(rt, sid);
  if (s.createdBy !== me) throw new PartyError('invalid', 'only the creator can take a session back');
  if (s.status === 'archived') return;
  try {
    await ports.docs.update<StoredSession>(COLL.sessions, sid, (cur) => {
      if (!cur) throw new PartyError('missing', sid);
      const touched = Object.keys(cur.sealed).some((m) => m !== me && stepsOf(cur.sealed, m).length > 0);
      if (touched || cur.finishedAt !== undefined) throw new PartyError('too-late');
      return { ...cur, withdrawnAt: ports.now() };
    });
  } catch (err) {
    throw asPartyError(err);
  }
  const own = [packId(sid, me), draftId(sid, me), ...s.steps.map((_, i) => entryId(sid, i, me))];
  const ops: BatchOp[] = own.filter((id) => ports.docs.get<Json>(COLL.entries, id)).map((id) => ({ op: 'del', coll: COLL.entries, id }));
  if (ops.length) await ports.docs.batch(ops);
}

// ---- Hooks ------------------------------------------------------------------------------------------------

export function useSession<Cfg = unknown, Step = unknown, Sum = unknown>(id: string | null | undefined): SessionView<Cfg, Step, Sum> {
  const ports = getPorts();
  const { me, partner } = ports.hooks.useIdentity();
  const online = ports.hooks.useOnline();
  const settled = ports.hooks.useSettled(COLL.sessions);
  const { doc } = ports.hooks.useDoc<StoredSession>(COLL.sessions, id);
  const { doc: draft } = ports.hooks.useDoc<DraftDoc>(COLL.entries, id && me ? draftId(id, me) : null);
  const shared = useOnePhone(id);
  const session = shared?.session ?? sessionOf(doc, ports.now());
  const steps = useMemo(() => draftSteps(draft), [draft]);

  let cursor = shared ? onePhoneCursor(shared) : session && me ? cursorOf(session, me, steps) : undefined;
  // Offline, my own seal may complete a step the server has not been able to open yet. There is nothing to show, so
  // carry on with whatever else there is to do; the reveal comes back by itself with the connection.
  const popId = !shared && session && partner && cursor?.phase === 'reveal'
    ? (session.reveal === 'per-session' ? packId(session.id, partner) : entryId(session.id, cursor.step, partner)) : null;
  const { doc: pop } = ports.hooks.useDoc<unknown>(COLL.entries, popId);
  if (!online && popId && session && me && (!pop || pop.locked)) cursor = cursorPast(session, me, partner, ports.docs.get);

  const phase = cursor?.phase;
  const step = cursor?.step;
  const status = session ? 'ready' : id && settled ? 'missing' : 'loading';
  return useMemo(() => {
    const view: SessionView<Cfg, Step, Sum> = {
      status,
      withdraw: async () => { await withdrawOn(runtime(), need(id)); },
      markWatched: async (which) => { await markWatchedOn(runtime(), need(id), which); },
    };
    if (session) view.session = session as PartySession<Cfg, Step, Sum>;
    if (phase !== undefined && step !== undefined) view.cursor = { phase, step };
    return view;
  }, [status, session, phase, step, id]);
}

function need(id: string | null | undefined): string {
  if (!id) throw new PartyError('missing');
  return id;
}

/** The cursor as if the reveals that are still sealed on the server did not exist yet. */
function cursorPast(s: PartySession, me: string, partner: string | null,
  get: <T>(coll: string, id: string) => Doc<T> | undefined) {
  if (s.reveal === 'per-session' || !partner) return { phase: 'waiting', step: -1 } as const;
  const shut = s.revealedSteps.filter((i) => {
    const d = get<unknown>(COLL.entries, entryId(s.id, i, partner));
    return !d || d.locked;
  });
  const next = cursorOf({ ...s, watched: { ...s.watched, [me]: [...stepsOf(s.watched, me), ...shut] } }, me);
  return next.phase === 'done' ? { phase: 'waiting', step: -1 } as const : next;
}

function useAllSessions(): { all: PartySession[]; me: string | null; partner: string | null; settled: boolean } {
  const ports = getPorts();
  const { me, partner } = ports.hooks.useIdentity();
  const { docs } = ports.hooks.useCollection<StoredSession>(COLL.sessions);
  const settled = ports.hooks.useSettled(COLL.sessions);
  const all = useMemo(() => {
    const nowMs = ports.now();
    return docs.map((d) => sessionOf(d, nowMs)).filter((s): s is PartySession => s !== undefined);
  }, [docs, ports]);
  return { all, me, partner, settled };
}

export function useModuleSessions(moduleId: ModuleId): ModuleSessions {
  const { all, me, partner, settled } = useAllSessions();
  const lists = useMemo<ModuleSessions>(() => {
    const l = listsOf(all.filter((s) => s.moduleId === moduleId), me ?? '', partner);
    return { ...l, canBank: l.banked < MAX_BANKED };
  }, [all, moduleId, me, partner]);

  // My notice for this game has done its job once nothing here is for me any more.
  const empty = lists.forMe.length === 0 && lists.toReveal.length === 0;
  const before = useRef<boolean | null>(null);
  useEffect(() => {
    if (!settled || !me) return;
    const first = before.current === null;
    const changed = before.current === false;
    before.current = empty;
    // An empty first look counts only inside the game itself: the Sandbar peeks at every game.
    if (empty && (changed || (first && runtimeOrNull()?.moduleId === moduleId))) {
      background('clearing a notice', getPorts().clearNotice(noticeKey(moduleId, me)));
    }
  }, [settled, empty, me, moduleId]);
  return lists;
}

export function usePartyWaiting(): PartyWaiting {
  const { all, me, partner } = useAllSessions();
  return useMemo(() => {
    const l = listsOf(all, me ?? '', partner);
    const byModule: PartyWaiting['byModule'] = {};
    const count = (list: PartySession[], key: 'forMe' | 'toReveal' | 'mineWaiting'): void => {
      for (const s of list) (byModule[s.moduleId] ??= { forMe: 0, toReveal: 0, mineWaiting: 0 })[key] += 1;
    };
    count(l.forMe, 'forMe');
    count(l.toReveal, 'toReveal');
    count(l.mineWaiting, 'mineWaiting');
    const sessions = [...new Set([...l.forMe, ...l.toReveal])].sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1));
    return { total: sessions.length, byModule, sessions };
  }, [all, me, partner]);
}
