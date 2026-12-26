// The Raft key's promises: nothing is kept before the server agrees, only the hash travels, and words that open nothing
// any more are not shown.
import { beforeEach, describe, expect, it, vi } from 'vitest';

class ApiError extends Error {
  constructor(readonly code: string, readonly retryAfter?: number) {
    super(code);
  }
}
class OfflineError extends Error {}

const world = vi.hoisted(() => ({
  me: { id: 'wren', name: 'Wren' } as { id: string; name: string } | null,
  partner: { id: 'juno', name: 'Juno' } as { id: string; name: string } | null,
  recoveryKey: false as boolean | undefined,
  refuse: [] as unknown[],
  hashes: [] as string[],
  flags: {} as Record<string, Record<string, unknown> | undefined>,
  stored: undefined as Record<string, unknown> | undefined,
  sent: [] as { to: string; kind: string }[],
}));

const get = () => ({ status: world.me ? 'ready' : 'signed-out', me: world.me, partner: world.partner, recoveryKey: world.recoveryKey });
const answer = async (hash: string) => {
  const err = world.refuse.shift();
  if (err) throw err;
  world.hashes.push(hash);
};

vi.mock('react', async (real) => ({
  ...(await real<typeof import('react')>()),
  useMemo: (make: () => unknown) => make(),
  useSyncExternalStore: (_: unknown, snapshot: () => unknown) => snapshot(),
}));
vi.mock('./words', async (real) => {
  const words = await real<typeof import('./words')>();
  return { ...words, wordsToKeyHash: (w: string[]) => words.wordsToKeyHash(w, 1) }; // the real work factor is tested in logic.test.ts
});
vi.mock('idb-keyval', () => ({
  get: async () => world.stored,
  set: async (_: string, v: Record<string, unknown>) => void (world.stored = v),
  del: async () => void (world.stored = undefined),
}));
vi.mock('@/core/notify', () => ({ notify: { send: async (n: { to: string; kind: string }) => void world.sent.push({ to: n.to, kind: n.kind }) } }));
vi.mock('@/core/sdk', () => ({
  ApiError, OfflineError, now: () => 1_000_000, newId: () => `id${world.hashes.length}`,
  useSession: get,
  useDoc: (_: string, id?: string) => ({ data: id ? world.flags[id] : undefined }),
  db: { merge: async (_: string, id: string, patch: Record<string, unknown>) => void (world.flags[id] = { ...world.flags[id], ...patch }) },
  session: {
    get, subscribe: () => () => undefined,
    setRecoveryKey: async (hash: string) => {
      await answer(hash);
      world.recoveryKey = true;
    },
    redeemRecoveryKey: answer,
  },
}));

const { redeem, useRaftKey, useRaftKeyStatus } = await import('./key');
const { forgetWords } = await import('./words-store');
const { NotAvailableError } = await import('./unavailable');
const { wordsToKeyHash } = await import('./words');

beforeEach(async () => {
  await forgetWords();
  Object.assign(world, {
    me: { id: 'wren', name: 'Wren' }, partner: { id: 'juno', name: 'Juno' }, recoveryKey: false, refuse: [], hashes: [], flags: {}, sent: [],
  });
});

describe('making a key', () => {
  it('sends only the hash, and tells the partner no more than that there is one', async () => {
    const words = await useRaftKey().make();
    expect(world.hashes).toEqual([await wordsToKeyHash(words)]);
    expect(useRaftKey()).toMatchObject({ has: true, wordsOnThisPhone: words });
    expect(useRaftKeyStatus()).toEqual({ available: true, mine: true, theirs: false });
    expect(Object.keys(world.flags.wren!).sort()).toEqual(['hasRaftKey', 'keyId', 'raftKeyMadeDay', 'v']);
  });

  it('keeps nothing when the server did not take it', async () => {
    world.refuse = [new OfflineError()];
    await expect(useRaftKey().make()).rejects.toBeInstanceOf(OfflineError);
    expect([world.stored, world.flags.wren, useRaftKey().wordsOnThisPhone]).toEqual([undefined, undefined, null]);
  });

  it('draws again when the words are taken, but not for ever', async () => {
    world.refuse = [new ApiError('conflict')];
    expect(await useRaftKey().make()).toHaveLength(6);
    world.refuse = [1, 2, 3].map(() => new ApiError('conflict'));
    await expect(useRaftKey().make()).rejects.toMatchObject({ code: 'conflict' });
  });

  it('is not available where the server says nothing about keys', async () => {
    world.recoveryKey = undefined;
    expect(useRaftKeyStatus()).toEqual({ available: false, mine: false, theirs: false });
    await expect(useRaftKey().make()).rejects.toBeInstanceOf(NotAvailableError);
  });

  it('hides words that open nothing any more, and those of another member', async () => {
    await useRaftKey().make();
    world.flags.wren = { ...world.flags.wren, keyId: 'made-on-my-other-phone' };
    expect(useRaftKey()).toMatchObject({ has: true, wordsOnThisPhone: null });
    await useRaftKey().make();
    world.me = { id: 'someone-else', name: 'Else' };
    expect(useRaftKey().wordsOnThisPhone).toBeNull();
  });
});

describe('coming aboard with it', () => {
  const words = ['one', 'two', 'three', 'four', 'five', 'six'];

  it('signs in, then tells my phones and my partner once each', async () => {
    expect(await redeem({ kind: 'raft-key', words })).toEqual({ ok: true, memberId: 'wren' });
    await vi.waitFor(() => expect(world.sent).toEqual([{ to: 'wren', kind: 'device.key' }, { to: 'partner', kind: 'device.joined' }]));
  });

  it('gives each refusal its own reason', async () => {
    const said = async (err: unknown) => {
      world.refuse = [err];
      return redeem({ kind: 'raft-key', words });
    };
    expect(await said(new ApiError('bad_code'))).toEqual({ ok: false, reason: 'unknown' });
    expect(await said(new OfflineError())).toEqual({ ok: false, reason: 'offline' });
    expect(await said(new ApiError('rate_limited', 60))).toEqual({ ok: false, reason: 'rate-limited', retryAt: 1_060_000 });
    await expect(said(new ApiError('server'))).rejects.toMatchObject({ code: 'server' });
    await expect(redeem({ kind: 'boarding-pass', code: 'K7QM2XWD' })).rejects.toBeInstanceOf(NotAvailableError);
    expect(world.sent).toEqual([]);
  });
});
