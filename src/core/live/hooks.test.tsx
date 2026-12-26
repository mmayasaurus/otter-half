// @vitest-environment happy-dom
// The React hooks against a fake SDK: one "phone" renders the hooks, the partner is driven directly
// (a bare LiveEngine on the same fake channel, or writes into the fake document store).
import { StrictMode, act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

interface FakeDoc {
  coll: string;
  id: string;
  data: unknown;
  rev: number;
  locked: boolean;
  private: boolean;
  createdBy: string;
}

const fake = vi.hoisted(() => {
  const state = {
    docs: new Map<string, Map<string, FakeDoc>>(),
    lists: new Map<string, FakeDoc[]>(),
    subs: new Map<string, Set<() => void>>(),
    conn: { online: true, syncing: false, pendingWrites: 0 },
    connSubs: new Set<() => void>(),
    partner: { id: 'bo', name: 'Bo', color: '#000', otter: { fur: '#000', belly: '#fff' }, joinedAt: 1 } as { id: string; name: string } | null,
    me: { id: 'amy', name: 'Amy', color: '#000', otter: { fur: '#000', belly: '#fff' }, joinedAt: 1 },
    hub: null as null | { transport(id: string): { send(m: unknown): void; on(cb: (m: unknown, from: string) => void): () => void } },
    channels: new Map<string, unknown>(),
    updateCalls: 0,
    conflictOnce: null as null | (() => void),
  };
  const coll = (name: string): Map<string, FakeDoc> => {
    let c = state.docs.get(name);
    if (!c) state.docs.set(name, (c = new Map()));
    return c;
  };
  const emit = (name: string): void => {
    state.lists.delete(name);
    state.subs.get(name)?.forEach((fn) => fn());
  };
  const put = (name: string, id: string, data: unknown, by: string, extra: Partial<FakeDoc> = {}): FakeDoc => {
    const cur = coll(name).get(id);
    const doc: FakeDoc = { coll: name, id, data, rev: (cur?.rev ?? 0) + 1, locked: false, private: false, createdBy: cur?.createdBy ?? by, ...extra };
    coll(name).set(id, doc);
    emit(name);
    return doc;
  };
  const mergePatch = (target: unknown, patch: unknown): unknown => {
    if (typeof patch !== 'object' || patch === null || Array.isArray(patch)) return patch;
    const out: Record<string, unknown> = typeof target === 'object' && target !== null && !Array.isArray(target) ? { ...(target as object) } : {};
    for (const [k, v] of Object.entries(patch)) {
      if (v === null) delete out[k];
      else out[k] = mergePatch(out[k], v);
    }
    return out;
  };
  return { state, coll, emit, put, mergePatch };
});

vi.mock('@/core/sdk', async () => {
  const { state, coll, emit, put, mergePatch } = fake;
  const react = await import('react');
  const db = {
    get: (c: string, id: string) => coll(c).get(id),
    list: (c: string) => {
      let l = state.lists.get(c);
      if (!l) state.lists.set(c, (l = [...coll(c).values()].sort((a, b) => (a.id < b.id ? -1 : 1))));
      return l;
    },
    load: async () => {},
    isLoading: () => false,
    subscribe: (c: string, cb: () => void) => {
      let s = state.subs.get(c);
      if (!s) state.subs.set(c, (s = new Set()));
      s.add(cb);
      return () => void s.delete(cb);
    },
    set: async (c: string, id: string, data: unknown, opts?: { sealed?: string }) => {
      const doc = put(c, id, data, state.me.id, { private: Boolean(opts?.sealed) });
      if (opts?.sealed) {
        // The fake server: once both members have a doc under this seal key, open both.
        const all = [...coll(c).values()].filter((d) => d.id.startsWith(opts.sealed + '.'));
        if (new Set(all.map((d) => d.createdBy)).size >= 2) {
          for (const d of all) coll(c).set(d.id, { ...d, locked: false, private: false, data: d.locked ? (d as FakeDoc & { hidden?: unknown }).hidden ?? d.data : d.data });
          emit(c);
        }
      }
      return doc;
    },
    merge: async (c: string, id: string, patch: unknown) => put(c, id, mergePatch(coll(c).get(id)?.data, patch), state.me.id),
    update: async (c: string, id: string, fn: (cur: unknown) => unknown) => {
      for (let attempt = 0; attempt < 5; attempt++) {
        state.updateCalls += 1;
        const cur = coll(c).get(id);
        const next = fn(cur?.data);
        if (state.conflictOnce) {
          // Someone else writes between my read and my write: compare-and-set fails, try again.
          const interfere = state.conflictOnce;
          state.conflictOnce = null;
          interfere();
          continue;
        }
        return put(c, id, next, state.me.id);
      }
      throw new Error('conflict');
    },
  };
  const useStore = <T,>(subscribe: (cb: () => void) => () => void, get: () => T): T => react.useSyncExternalStore(subscribe, get, get);
  return {
    db,
    now: () => Date.now(),
    newId: () => `id${Math.random()}`,
    channel: (name: string) => {
      let ch = state.channels.get(name);
      if (!ch) {
        const t = state.hub!.transport(state.me.id);
        const peers = new Set<(m: unknown, from: string) => void>();
        t.on((m, from) => {
          const env = m as { ch: string; m: unknown };
          if (env.ch === name) peers.forEach((cb) => cb(env.m, from));
        });
        ch = {
          send: (m: unknown) => t.send({ ch: name, m }),
          on: (cb: (m: unknown, from: string) => void) => {
            peers.add(cb);
            return () => void peers.delete(cb);
          },
        };
        state.channels.set(name, ch);
      }
      return ch;
    },
    useMe: () => state.me,
    usePartner: () => state.partner,
    useConnection: () => useStore((cb) => (state.connSubs.add(cb), () => void state.connSubs.delete(cb)), () => state.conn),
    usePresence: () => ({ online: true, at: null, lastSeen: null, state: {} }),
    useDoc: (c: string, id: string | null) => {
      const doc = useStore((cb) => db.subscribe(c, cb), () => (id ? db.get(c, id) : undefined));
      return { doc, data: doc && !doc.locked ? doc.data : undefined, loading: false };
    },
    useCollection: (c: string) => ({ docs: useStore((cb) => db.subscribe(c, cb), () => db.list(c)), loading: false }),
  };
});

import { LiveEngine, type LiveTransport } from './engine';
import { roomCollection, useRoom, useSealedRound, type Room, type SealedRound } from './room';
import { sealedDocId } from './roomLogic';
import { createFakeHub } from './testkit';
import { useEphemeralState } from './useEphemeralState';
import { isLiveNow } from './now';
import { liveChannelName, useLiveSession, type LiveSession } from './useLiveSession';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let host: HTMLElement;
const run = (ms: number): void => act(() => void vi.advanceTimersByTime(ms));
const settle = async (): Promise<void> => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};

/** A channel-scoped transport for the scripted partner, matching the fake SDK's envelope. */
function partnerTransport(name: string, id = 'bo'): LiveTransport {
  const t = fake.state.hub!.transport(id);
  return {
    send: (m) => t.send({ ch: name, m }),
    on: (cb) => t.on((m, from) => {
      const env = m as { ch: string; m: unknown };
      if (env.ch === name) cb(env.m, from);
    }),
  };
}

function mount<T>(useIt: () => T, strict = false): { current: T } {
  const box = { current: undefined as T };
  function Probe(): null {
    box.current = useIt();
    return null;
  }
  act(() => root.render(strict ? createElement(StrictMode, null, createElement(Probe)) : createElement(Probe)));
  return box;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1_700_000_000_000);
  fake.state.docs.clear();
  fake.state.lists.clear();
  fake.state.subs.clear();
  fake.state.channels.clear();
  fake.state.conn = { online: true, syncing: false, pendingWrites: 0 };
  fake.state.partner = { id: 'bo', name: 'Bo' };
  fake.state.hub = createFakeHub();
  fake.state.updateCalls = 0;
  fake.state.conflictOnce = null;
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  vi.restoreAllMocks();
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

interface Count {
  n: Record<string, number>;
}

describe('useLiveSession', () => {
  const options = {
    feature: 'meta-demo-live',
    sessionId: 't1',
    init: ({ players }: { players: string[] }): Count => ({ n: Object.fromEntries(players.map((p) => [p, 0])) }),
    reduce: (s: Count, _i: { tap: 1 }, ctx: { from: string }): Count => ({ n: { ...s.n, [ctx.from]: s.n[ctx.from] + 1 } }),
  };

  function partner(): LiveEngine<Count, { tap: 1 }, null> {
    const e = new LiveEngine<Count, { tap: 1 }, null>({
      me: 'bo',
      partner: 'amy',
      transport: partnerTransport(liveChannelName('meta-demo-live', 't1')),
      now: () => Date.now(),
      localNow: () => Date.now(),
      init: options.init,
      reduce: options.reduce,
    });
    e.start();
    return e;
  }

  it('names its channel after the feature and session', () => {
    expect(liveChannelName('arcade-blocks')).toBe('arcade-blocks.live');
    expect(liveChannelName('arcade-blocks', 'table-2')).toBe('arcade-blocks.live.table-2');
  });

  it('goes from idle to a shared lobby, through the countdown, into play — under StrictMode', () => {
    const bo = partner();
    const live = mount<LiveSession<Count, { tap: 1 }, null>>(() => useLiveSession(options), true);
    expect(live.current.phase).toBe('idle');
    run(100);
    expect(live.current).toMatchObject({ phase: 'lobby', partnerConnected: true, feature: 'meta-demo-live', sessionId: 't1' });
    // StrictMode mounts twice, so either phone may end up hosting — but exactly one, and both agree on which.
    expect(live.current.isHost).toBe(!bo.getView().isHost);
    expect(live.current.hostId).toBe(bo.getView().hostId);
    expect(live.current.me.id).toBe('amy');
    expect(live.current.partner?.id).toBe('bo');
    act(() => live.current.setReady(true));
    bo.setReady(true);
    run(50);
    expect(live.current.phase).toBe('countdown');
    expect(live.current.startAt).toBe(bo.getView().startAt);
    run(3100);
    expect(live.current.phase).toBe('playing');
    act(() => void live.current.send({ tap: 1 }));
    bo.send({ tap: 1 });
    run(200);
    expect(live.current.state).toEqual({ n: { amy: 1, bo: 1 } });
    expect(bo.getView().state).toEqual({ n: { amy: 1, bo: 1 } });
    expect(live.current.elapsed()).toBeGreaterThan(0);
    bo.stop();
  });

  it('says that the two of us are live, from the shared lobby until one of us leaves', () => {
    const bo = partner();
    const live = mount<LiveSession<Count, { tap: 1 }, null>>(() => useLiveSession(options), true);
    expect(isLiveNow()).toBe(false);
    run(100);
    expect(live.current.phase).toBe('lobby');
    expect(isLiveNow()).toBe(true);
    act(() => root.render(null));
    expect(isLiveNow()).toBe(false);
    bo.stop();
  });

  it('keeps the action functions stable across re-renders and uses the latest reducer', () => {
    const bo = partner();
    let bonus = 1;
    const live = mount<LiveSession<Count, { tap: 1 }, null>>(() =>
      useLiveSession({
        ...options,
        reduce: (s: Count, _i: { tap: 1 }, ctx: { from: string }): Count => ({ n: { ...s.n, [ctx.from]: s.n[ctx.from] + bonus } }),
      }),
    );
    run(100);
    const send = live.current.send;
    act(() => live.current.setReady(true));
    bo.setReady(true);
    run(3200);
    expect(live.current.send).toBe(send);
    bonus = 5;
    act(() => void live.current.send({ tap: 1 }));
    expect(live.current.state!.n.amy).toBe(5);
    bo.stop();
  });

  it('follows the connection: offline pauses the round, online resumes it', () => {
    const bo = partner();
    const live = mount<LiveSession<Count, { tap: 1 }, null>>(() => useLiveSession(options));
    run(100);
    act(() => live.current.setReady(true));
    bo.setReady(true);
    run(3200);
    act(() => {
      fake.state.conn = { ...fake.state.conn, online: false };
      fake.state.connSubs.forEach((fn) => fn());
    });
    expect(live.current).toMatchObject({ paused: true, reconnecting: true, waitingFor: 'me' });
    act(() => {
      fake.state.conn = { ...fake.state.conn, online: true };
      fake.state.connSubs.forEach((fn) => fn());
    });
    run(100);
    expect(live.current).toMatchObject({ paused: false, phase: 'playing' });
    bo.stop();
  });

  it('pauses when the page is hidden and says goodbye on unmount', () => {
    const bo = partner();
    const live = mount<LiveSession<Count, { tap: 1 }, null>>(() => useLiveSession(options));
    run(100);
    act(() => live.current.setReady(true));
    bo.setReady(true);
    run(3200);
    const visibility = vi.spyOn(document, 'visibilityState', 'get');
    visibility.mockReturnValue('hidden');
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    run(50);
    expect(live.current.paused).toBe(true);
    expect(bo.getView()).toMatchObject({ paused: true, reconnecting: true });
    visibility.mockReturnValue('visible');
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    run(100);
    expect(bo.getView().paused).toBe(false);
    act(() => root.render(null));
    run(50);
    expect(bo.getView().partnerConnected).toBe(false);
    visibility.mockRestore();
    bo.stop();
  });

  it('solo: the same options run alone without a partner', () => {
    fake.state.partner = null;
    const live = mount<LiveSession<Count, { tap: 1 }, null>>(() => useLiveSession({ ...options, solo: true }));
    expect(live.current).toMatchObject({ phase: 'lobby', solo: true, partner: null });
    act(() => live.current.startSolo());
    run(3100);
    expect(isLiveNow()).toBe(false);
    act(() => void live.current.send({ tap: 1 }));
    expect(live.current.state).toEqual({ n: { amy: 1 } });
    act(() => live.current.end(null));
    expect(live.current.phase).toBe('ended');
    act(() => live.current.reset());
    expect(live.current.phase).toBe('lobby');
  });
});

describe('useRoom', () => {
  interface S {
    score: number;
  }
  const coll = roomCollection('meta-demo-live');

  it('shows the initial state until something is written, then the stored state', async () => {
    const room = mount<Room<S>>(() => useRoom<S>('meta-demo-live', 'main', { score: 0 }));
    expect(room.current).toMatchObject({ state: { score: 0 }, round: 1, game: 1, exists: false, roundKey: 'main.g1.r1' });
    await act(async () => void (await room.current.update((s) => ({ score: s.score + 2 }))));
    expect(room.current).toMatchObject({ state: { score: 2 }, exists: true });
    expect(fake.coll(coll).get('main')!.data).toMatchObject({ v: 1, state: { score: 2 }, round: 1 });
  });

  it('retries an update that loses a race and applies it on top of the partner\'s change', async () => {
    const room = mount<Room<S>>(() => useRoom<S>('meta-demo-live', 'main', { score: 0 }));
    await act(async () => void (await room.current.update(() => ({ score: 1 }))));
    fake.state.conflictOnce = () => {
      const cur = fake.coll(coll).get('main')!.data as { state: S };
      fake.put(coll, 'main', { ...cur, state: { score: cur.state.score + 10 } }, 'bo');
    };
    let result: S | undefined;
    await act(async () => {
      result = await room.current.update((s) => ({ score: s.score + 1 }));
    });
    expect(result).toEqual({ score: 12 });
    expect(room.current.state).toEqual({ score: 12 });
  });

  it('advances a round once when both ask, and clears the markers', async () => {
    const room = mount<Room<S>>(() => useRoom<S>('meta-demo-live', 'main', { score: 0 }));
    await act(async () => void (await room.current.setReady()));
    expect(room.current.ready).toEqual({ mine: true, theirs: false, both: false });
    act(() => void fake.put(coll, 'main', fake.mergePatch(fake.coll(coll).get('main')!.data, { marks: { bo: { ready: 100_001, seen: 100_001 } } }), 'bo'));
    expect(room.current.ready).toEqual({ mine: true, theirs: true, both: true });
    expect(room.current.seen).toEqual({ mine: false, theirs: true, both: false });
    // The partner advances first, from the same round I am about to advance from.
    const stale = room.current;
    act(() => {
      const cur = fake.coll(coll).get('main')!.data as { round: number };
      fake.put(coll, 'main', { ...cur, round: 2 }, 'bo');
    });
    let landed = 0;
    await act(async () => {
      landed = await stale.nextRound((s) => ({ score: s.score + 100 }));
    });
    expect(landed).toBe(2);
    expect(room.current).toMatchObject({ round: 2, state: { score: 0 }, roundKey: 'main.g1.r2' });
    expect(room.current.ready).toEqual({ mine: false, theirs: false, both: false });
    await act(async () => void (await room.current.nextRound((s) => ({ score: s.score + 100 }))));
    expect(room.current).toMatchObject({ round: 3, state: { score: 100 } });
  });

  it('reset starts a new game with a new round key', async () => {
    const room = mount<Room<S>>(() => useRoom<S>('meta-demo-live', 'main', { score: 0 }));
    await act(async () => void (await room.current.nextRound((s) => ({ score: s.score + 7 }))));
    await act(async () => void (await room.current.markSeen()));
    await act(async () => void (await room.current.reset()));
    expect(room.current).toMatchObject({ round: 1, game: 2, state: { score: 0 }, roundKey: 'main.g2.r1' });
    expect(room.current.seen.mine).toBe(false);
    await act(async () => void (await room.current.reset({ score: 50 })));
    expect(room.current).toMatchObject({ game: 3, state: { score: 50 } });
  });

  it('when not paired, "both" means just me', async () => {
    fake.state.partner = null;
    const room = mount<Room<S>>(() => useRoom<S>('meta-demo-live', 'main', { score: 0 }));
    await act(async () => void (await room.current.setReady()));
    expect(room.current.ready).toEqual({ mine: true, theirs: false, both: true });
    await act(async () => void (await room.current.setReady(false)));
    expect(room.current.ready.mine).toBe(false);
  });
});

describe('useSealedRound', () => {
  const picks = 'meta-demo-live.picks';
  const key = 'main.g1.r1';

  it('walks through: nobody → they answered (hidden) → I answer → revealed', async () => {
    const round = mount<SealedRound<number>>(() => useSealedRound<number>(picks, key));
    expect(round.current).toMatchObject({ iAnswered: false, theyAnswered: false, revealed: false, mine: null, theirs: null });
    // The partner seals first: I see a locked document without its content.
    act(() => void fake.put(picks, sealedDocId(key, 'bo'), null, 'bo', { locked: true, private: true, ...({ hidden: 4 } as object) }));
    expect(round.current).toMatchObject({ theyAnswered: true, revealed: false, theirs: null });
    let ok = false;
    await act(async () => {
      ok = await round.current.submit(6);
    });
    expect(ok).toBe(true);
    expect(round.current).toEqual(expect.objectContaining({ mine: 6, theirs: 4, iAnswered: true, theyAnswered: true, revealed: true }));
    // A sealed answer cannot be replaced.
    await act(async () => {
      ok = await round.current.submit(9);
    });
    expect(ok).toBe(false);
    expect(round.current.mine).toBe(6);
  });

  it('is inert without a key and scoped to its own round', async () => {
    const idle = mount<SealedRound<number>>(() => useSealedRound<number>(picks, null));
    let ok = true;
    await act(async () => {
      ok = await idle.current.submit(3);
    });
    expect(ok).toBe(false);
    act(() => void fake.put(picks, sealedDocId('main.g1.r9', 'bo'), 2, 'bo'));
    const round = mount<SealedRound<number>>(() => useSealedRound<number>(picks, key));
    expect(round.current.theyAnswered).toBe(false);
  });
});

describe('useEphemeralState', () => {
  type Tuple = ReturnType<typeof useEphemeralState<{ x: number }>>;
  const name = 'meta-demo-live.cursor';

  it('shares a value, last write wins, and answers a late joiner', async () => {
    const theirs: unknown[] = [];
    const bo = partnerTransport(name);
    bo.on((m) => theirs.push(m));
    const eph = mount<Tuple>(() => useEphemeralState(name, { x: 0 }));
    run(10);
    expect(theirs).toEqual([{ t: 'q' }]);
    expect(eph.current[0]).toEqual({ x: 0 });
    expect(eph.current[2]).toEqual({ updatedBy: null, updatedAt: 0, mine: false });

    act(() => eph.current[1]({ x: 1 }));
    act(() => eph.current[1]((p) => ({ x: p.x + 1 })));
    run(100);
    const sent = theirs.filter((m) => (m as { t: string }).t === 'v') as Array<{ v: { x: number }; a: number }>;
    expect(sent[sent.length - 1].v).toEqual({ x: 2 });
    expect(sent.length).toBeLessThanOrEqual(2); // throttled: latest wins
    expect(eph.current[2]).toMatchObject({ updatedBy: 'amy', mine: true });

    // An older write from the partner loses; a newer one wins.
    bo.send({ t: 'v', v: { x: 50 }, a: sent[sent.length - 1].a - 10 });
    run(10);
    expect(eph.current[0]).toEqual({ x: 2 });
    bo.send({ t: 'v', v: { x: 99 }, a: Date.now() + 5 });
    run(10);
    expect(eph.current[0]).toEqual({ x: 99 });
    expect(eph.current[2]).toMatchObject({ updatedBy: 'bo', mine: false });

    // The partner's value is current and they ask (their phone reloaded and lost it): they get their own value
    // back, still signed as theirs, never a stale one of mine.
    const before = theirs.length;
    bo.send({ t: 'q' });
    run(200);
    expect(theirs.length).toBe(before + 1);
    expect(theirs[theirs.length - 1]).toMatchObject({ t: 'v', v: { x: 99 }, b: 'bo' });
    // Once I write again, a late joiner gets my value.
    act(() => eph.current[1]({ x: 7 }));
    run(200);
    const n = theirs.length;
    bo.send({ t: 'q' });
    run(200);
    expect(theirs.length).toBe(n + 1);
    expect(theirs[theirs.length - 1]).toMatchObject({ t: 'v', v: { x: 7 } });
    await settle();
  });

  it('after a dropped connection both sides catch up', async () => {
    const theirs: unknown[] = [];
    const bo = partnerTransport(name);
    bo.on((m) => theirs.push(m));
    const eph = mount<Tuple>(() => useEphemeralState(name, { x: 0 }));
    const online = (up: boolean): void =>
      act(() => {
        fake.state.conn = { ...fake.state.conn, online: up };
        fake.state.connSubs.forEach((fn) => fn());
      });
    run(10);
    online(false);
    act(() => eph.current[1]({ x: 3 }));
    run(200);
    expect(eph.current[0]).toEqual({ x: 3 });
    theirs.length = 0;
    online(true);
    run(200);
    expect(theirs).toContainEqual({ t: 'q' });
    expect(theirs).toContainEqual(expect.objectContaining({ t: 'v', v: { x: 3 } }));
    await settle();
  });
});
