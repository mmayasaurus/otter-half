// Putting the Raft away: every transition of spec 4.7, with an injected clock and a small server.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const DAY = 86_400_000;
const START = 1_800_000_000_000;

const world = vi.hoisted(() => ({
  doc: undefined as Record<string, unknown> | undefined, joins: null as string | null,
  me: 'sam', partner: 'kit' as string | null, now: 0, online: true, deleted: 0, sent: [] as { kind: string; tag: string }[],
}));

vi.mock('@/core/sdk', () => {
  class OfflineError extends Error {}
  const reach = () => {
    if (!world.online) throw new OfflineError('offline');
  };
  return {
    OfflineError,
    now: () => world.now,
    useDoc: () => ({ data: world.doc }),
    session: {
      get: () => ({ me: { id: world.me, name: 'Sam' }, partner: world.partner ? { id: world.partner, name: 'Kit' } : null }),
      updateMe: async () => {
        reach();
        world.partner ??= world.joins;
      },
      deleteSpace: async () => {
        reach();
        world.deleted += 1;
      },
    },
    db: {
      get: () => (world.doc ? { data: world.doc } : undefined),
      update: async (_coll: string, _id: string, fn: (cur?: Record<string, unknown>) => Record<string, unknown> | undefined) => {
        reach();
        world.doc = fn(world.doc) ?? world.doc;
        return { data: world.doc };
      },
    },
  };
});
vi.mock('../platform/siblings', () => ({
  sendToPartner: async (post: { kind: string; tag: string }) => {
    world.sent.push(post);
  },
}));

const { givenNotice, keepRaft, leaveRaft, mayRemove, raftLife, removeEverythingNow } = await import('./life');
const leave = () => leaveRaft({ erasePrivateNow: false });
const as = (me: 'sam' | 'kit') => Object.assign(world, { me, partner: me === 'sam' ? 'kit' : 'sam' });

beforeEach(() => {
  Object.assign(world, { doc: undefined, me: 'sam', partner: 'kit', now: START, online: true, deleted: 0, sent: [], joins: null });
});

describe('giving notice', () => {
  it('sets a date thirty days on, tells the partner once and removes nothing', async () => {
    expect(await leave()).toEqual({ ok: true });
    expect(raftLife()).toEqual({ state: 'winding-down', leftBy: 'sam', leftAt: START, purgeAt: START + 30 * DAY });
    expect(world.sent.map((n) => n.kind)).toEqual(['raft.left']);
    expect(world.deleted).toBe(0);
  });

  it('never moves the date of a notice that stands, whoever asks again', async () => {
    await leave();
    const first = raftLife();
    as('kit').now += 5 * DAY;
    expect(await leave()).toEqual({ ok: true });
    expect(raftLife()).toEqual(first);
    expect(world.sent).toHaveLength(1);
    expect(givenNotice({ v: 1, ...first }, 'kit', world.now)).toEqual({ v: 1, ...first });
  });

  it('changes nothing without a connection', async () => {
    world.online = false;
    expect(await leave()).toEqual({ ok: false, reason: 'offline' });
    expect(world.doc).toBeUndefined();
    expect(world.sent).toEqual([]);
  });

  it('removes a Raft with nobody else aboard at once', async () => {
    world.partner = null;
    expect(await leave()).toEqual({ ok: true });
    expect(world.deleted).toBe(1);
  });

  it('removes nothing when a partner has joined that this phone has not heard of yet', async () => {
    Object.assign(world, { partner: null, joins: 'kit' });
    expect(await leave()).toEqual({ ok: false, reason: 'changed' });
    expect(world.deleted).toBe(0);
    expect(world.doc).toBeUndefined();
  });
});

describe('keeping the Raft', () => {
  it.each(['sam', 'kit'] as const)('%s can call the notice off, even after the date', async (who) => {
    await leave();
    as(who).now += 40 * DAY;
    expect(await keepRaft()).toEqual({ ok: true });
    expect(raftLife()).toEqual({ state: 'together' });
    expect(world.sent.map((n) => n.kind)).toEqual(['raft.left', 'raft.back']);
    expect(new Set(world.sent.map((n) => n.tag)).size).toBe(1);
  });

  it('says nothing to the partner when there was no notice', async () => {
    expect(await keepRaft()).toEqual({ ok: true });
    expect(world.sent).toEqual([]);
    expect(world.doc).toBeUndefined();
  });

  it('says so without a connection', async () => {
    world.online = false;
    expect(await keepRaft()).toEqual({ ok: false, reason: 'offline' });
  });
});

describe('removing everything', () => {
  it('makes the one who gave notice wait for the date', async () => {
    await leave();
    world.now = START + 30 * DAY - 1;
    expect(await removeEverythingNow()).toEqual({ ok: false, reason: 'not-yet' });
    expect(world.deleted).toBe(0);
    world.now += 1;
    expect(await removeEverythingNow()).toEqual({ ok: true });
    expect(world.deleted).toBe(1);
  });

  it('lets the other agree straight away', async () => {
    await leave();
    as('kit');
    expect(await removeEverythingNow()).toEqual({ ok: true });
    expect(world.deleted).toBe(1);
  });

  it('stops when the notice was called off meanwhile, and without a connection', async () => {
    await leave();
    as('kit');
    await keepRaft();
    expect(await removeEverythingNow()).toEqual({ ok: false, reason: 'changed' });
    world.doc = undefined;
    expect(await removeEverythingNow()).toEqual({ ok: false, reason: 'changed' });
    world.online = false;
    expect(await removeEverythingNow()).toEqual({ ok: false, reason: 'offline' });
    expect(world.deleted).toBe(0);
  });

  it('reads a damaged record as together, so it can never remove anything', () => {
    for (const raw of [null, 'x', {}, { state: 'winding-down' }, { state: 'winding-down', leftBy: 'sam', leftAt: 1, purgeAt: 'soon' }]) {
      expect(mayRemove(raw, 'kit', START)).toBe('changed');
    }
  });
});
