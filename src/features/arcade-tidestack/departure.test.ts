// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Stored = { id: string; rev: number; data: Record<string, unknown> };

/** A server and a phone in one: compare-and-set, a cache, and a connection that can be pulled. */
const net = vi.hoisted(() => ({
  online: true, loseAnswer: false, docs: new Map<string, Stored>(), subs: new Set<() => void>(), sets: 0,
  toasts: [] as string[], after: [] as unknown[][],
}));

vi.mock('@/core/ui', () => ({ toast: (line: string) => void net.toasts.push(line) }));
vi.mock('./voyage', async (original) => ({
  ...(await original<typeof import('./voyage')>()), afterPass: async (...args: unknown[]) => void net.after.push(args),
}));
vi.mock('@/core/sdk', async (original) => {
  const real = await original<typeof import('@/core/sdk')>();
  const key = (coll: string, id: string): string => `${coll}/${id}`;
  return {
    ...real,
    connection: {
      get: () => ({ online: net.online, syncing: false, pendingWrites: 0 }),
      subscribe: (cb: () => void) => {
        net.subs.add(cb);
        return () => net.subs.delete(cb);
      },
    },
    session: { subscribe: () => () => undefined, get: () => ({ status: 'ready', space: { id: 's' }, me: { id: 'me', name: 'Pip' }, partner: { id: 'you', name: 'Wren' } }) },
    db: {
      load: async () => undefined,
      subscribe: () => () => undefined,
      get: (coll: string, id: string) => net.docs.get(key(coll, id)),
      list: (coll: string) => [...net.docs].filter(([k]) => k.startsWith(`${coll}/`)).map(([, d]) => d),
      del: async (coll: string, id: string) => void net.docs.delete(key(coll, id)),
      set: async (coll: string, id: string, data: Record<string, unknown>, opts: { ifRev?: number } = {}) => {
        const now = net.docs.get(key(coll, id));
        if (opts.ifRev !== undefined) {
          net.sets += 1;
          if (!net.online) throw new real.OfflineError();
          if (opts.ifRev !== (now?.rev ?? 0)) throw new real.ConflictError();
        }
        const doc = { id, rev: (now?.rev ?? 0) + 1, data: JSON.parse(JSON.stringify(data)) as Record<string, unknown> };
        net.docs.set(key(coll, id), doc);
        if (opts.ifRev !== undefined && net.loseAnswer) throw new real.OfflineError();
        return doc;
      },
    },
  };
});

import type { Doc } from '@/core/sdk';
import { DRAFTS, WELLS, firstDoc, newVoyage, type CoopAction, type WellDoc } from './coop';
import { turnDriver } from './coopDriver';
import { alreadyThere, passTurn, sendSaved, watchDeparture } from './departure';
import { IN } from './rules';

const SEED = 21;
const me = { id: 'me', name: 'Pip' };
const three = ((): readonly CoopAction[] => {
  const d = turnDriver({ start: newVoyage(SEED), mine: '', theirs: '' });
  for (let i = 0; i < 3; i++) {
    d.tick([IN.DROP]);
    for (let s = 0; s < 60; s++) d.tick([]);
  }
  return d.actions;
})();
const well = (): Doc<WellDoc> => net.docs.get(`${WELLS}/voyage-1`) as unknown as Doc<WellDoc>;
const draft = (): Stored | undefined => net.docs.get(`${DRAFTS}/draft.me`);
const pass = () => passTurn({ doc: well(), actions: three, me, partnerId: 'you' });
const connect = (online: boolean): void => {
  net.online = online;
  net.subs.forEach((cb) => cb());
};

beforeEach(async () => {
  vi.useFakeTimers();
  // A watch left over from the test before finds nothing to send and ends.
  net.docs.clear();
  Object.assign(net, { online: true, loseAnswer: false });
  await vi.advanceTimersByTimeAsync(9000);
  Object.assign(net, { sets: 0, toasts: [], after: [] });
  net.docs.set(`${WELLS}/voyage-1`, { id: 'voyage-1', rev: 1, data: { ...firstDoc(SEED, 'me') } });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('passing the well', () => {
  it('goes straight out with a connection', async () => {
    expect(await pass()).toMatchObject({ kind: 'passed' });
    expect(well().data).toMatchObject({ turn: 'you', turnNo: 2 });
    expect(net.after).toHaveLength(1);
    expect(draft()).toBeUndefined();
    expect(net.toasts).toEqual([]);
  });

  it('waits on the phone without one, and sails from anywhere as soon as there is', async () => {
    connect(false);
    expect(await pass()).toEqual({ kind: 'offline' });
    expect(draft()?.data).toMatchObject({ leaving: true, wellId: 'voyage-1', baseRev: 1 });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(net.sets).toBe(0);
    // No screen of the game is up: nothing here ever mounted one.
    connect(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(well().data.turnNo).toBe(2);
    expect(draft()).toBeUndefined();
    expect(net.after).toHaveLength(1);
    expect(net.toasts).toEqual([expect.stringContaining('Wren')]);
    // The watch is over: no more tries.
    expect(net.subs.size).toBe(0);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(net.sets).toBe(1);
  });

  it('sends a turn that was saved before the app was closed', async () => {
    net.docs.set(`${DRAFTS}/draft.me`, { id: 'draft.me', rev: 1, data: { wellId: 'voyage-1', baseRev: 1, actions: three, leaving: true } });
    watchDeparture();
    watchDeparture();
    await vi.advanceTimersByTimeAsync(0);
    expect(well().data.turnNo).toBe(2);
    expect(net.sets).toBe(1);
  });

  it('leaves a draft alone that was not passed', async () => {
    net.docs.set(`${DRAFTS}/draft.me`, { id: 'draft.me', rev: 1, data: { wellId: 'voyage-1', baseRev: 1, actions: three } });
    expect(await sendSaved()).toBeNull();
    expect(draft()).toBeDefined();
    expect(net.sets).toBe(0);
  });

  it('still tells the partner when only the answer got lost', async () => {
    net.loseAnswer = true;
    expect(await pass()).toEqual({ kind: 'offline' });
    expect(well().data.turnNo).toBe(2);
    net.loseAnswer = false;
    await vi.advanceTimersByTimeAsync(8000);
    expect(net.sets).toBe(1);
    expect(net.after).toHaveLength(1);
    expect(draft()).toBeUndefined();
  });

  it('is not refused by its own first try', async () => {
    const old = well();
    await pass();
    // This phone still holds the well from before: the second try meets the first one on the server.
    expect(await passTurn({ doc: old, actions: three, me, partnerId: 'you' })).toMatchObject({ kind: 'passed' });
    expect(well().data.turnNo).toBe(2);
  });

  it('lets a turn go that no longer fits, and says so', async () => {
    connect(false);
    await pass();
    net.docs.set(`${WELLS}/voyage-1`, { id: 'voyage-1', rev: 5, data: { ...firstDoc(SEED, 'you'), turnNo: 4 } });
    connect(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(well().rev).toBe(5);
    expect(draft()).toBeUndefined();
    expect(net.toasts).toHaveLength(1);
  });

  it('sends one turn once, however often it is asked', async () => {
    const [one, two] = await Promise.all([pass(), pass()]);
    expect([one.kind, two.kind].sort()).toEqual(['busy', 'passed']);
    expect(net.after).toHaveLength(1);
  });

  it('knows its own turn in the well from anyone else’s', async () => {
    await pass();
    expect(alreadyThere(well(), three, 'me')).toMatchObject({ arrived: false, stages: [] });
    expect(alreadyThere(well(), three, 'you')).toBeNull();
    expect(alreadyThere(well(), three.slice(1), 'me')).toBeNull();
    expect(alreadyThere(undefined, three, 'me')).toBeNull();
  });
});
