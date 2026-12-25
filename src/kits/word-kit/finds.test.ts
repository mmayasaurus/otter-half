import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FIND_MILESTONES, MAX_QUEUED_FINDS, enqueue, milestoneReward, milestonesDue, readFind, readQueue } from './finds-core';
import { FINDS_COLL, RETRY_MS, createFindsStore } from './finds-store';
import { ROBIN, SAM, makePhone, makeServer } from './test-platform';

const item = (word: string, foundAt = 1) => ({ word, foundIn: 'word-ring', foundAt });
const KEY = 'word-kit:pending-finds:raft:m-robin';

describe('the pure parts', () => {
  it('reads a stored queue defensively', () => {
    expect(readQueue(undefined)).toEqual([]);
    expect(readQueue([null, 3, { word: 'No' }, item('sposh'), item('sposh', 2), { word: 'zoaea' }])).toEqual([
      item('sposh'), { word: 'zoaea', foundIn: '', foundAt: 0 },
    ]);
  });
  it('queues a word once and stops at 200', () => {
    expect(enqueue([], item('sposh'))).toEqual([item('sposh')]);
    expect(enqueue([item('sposh')], item('sposh', 9))).toBeNull();
    const full = Array.from({ length: MAX_QUEUED_FINDS }, (_, i) => item(`w${i}`));
    expect(enqueue(full, item('sposh'))).toBeNull();
    expect(enqueue(full.slice(1), item('sposh'))).toHaveLength(MAX_QUEUED_FINDS);
  });
  it('knows which milestones are due and what they pay', () => {
    expect(milestonesDue(24, new Set())).toEqual([]);
    expect(milestonesDue(25, new Set())).toEqual([25]);
    expect(milestonesDue(120, new Set([25]))).toEqual([50, 100]);
    expect(FIND_MILESTONES.map((m) => milestoneReward(m, true))).toEqual([1, 1, 3, 3, 5, 5].map((pearls) => ({ pearls })));
    expect(milestoneReward(500, false)).toEqual({ shells: 10 });
  });
  it('falls back to the creator when a document names no finder', () => {
    expect(readFind('sposh', { word: 'sposh' }, 'm-sam')).toEqual({ word: 'sposh', foundBy: 'm-sam', foundIn: '', foundAt: 0 });
    expect(readFind('sposh', null, 'm-sam')).toBeNull();
  });
});

describe('the store', () => {
  const isDeep = (word: string): boolean => word !== 'tide';
  const setup = () => {
    const server = makeServer();
    const a = makePhone(server, ROBIN, SAM);
    const b = makePhone(server, SAM, ROBIN);
    return { server, a, b, robin: createFindsStore(a.platform, isDeep), sam: createFindsStore(b.platform, isDeep) };
  };
  const docs = (server: ReturnType<typeof makeServer>) => [...server.docs.values()].filter((doc) => doc.coll === FINDS_COLL);
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('creates a find once and pays for it once', async () => {
    const { server, a, b, robin, sam } = setup();
    expect(await robin.record('Sposh', 'word-ring')).toEqual({ first: true, confirmed: true });
    expect(await robin.record('sposh', 'word-ring')).toEqual({ first: false, confirmed: true });
    expect(await sam.record('sposh', 'word-ring')).toEqual({ first: false, confirmed: true });
    await robin.settled();
    expect(docs(server).map((doc) => doc.data)).toEqual([{ word: 'sposh', foundBy: 'm-robin', foundIn: 'word-ring', foundAt: server.clock }]);
    expect(a.grants).toEqual([{ feature: 'word-ring', reason: expect.any(String), shells: 2, xp: 1, key: 'word-kit:find:sposh' }]);
    expect(b.grants).toEqual([]);
    expect(sam.isKnown('sposh')).toBe(true);
    expect(sam.snapshot().finds).toEqual(robin.snapshot().finds);
  });

  it('gives a race to exactly one phone', async () => {
    const { server, a, b, robin, sam } = setup();
    const results = await Promise.all([robin.record('sposh', 'word-ring'), sam.record('sposh', 'word-ring')]);
    expect(results.filter((r) => r.first && r.confirmed)).toHaveLength(1);
    expect(results.filter((r) => !r.first && r.confirmed)).toHaveLength(1);
    await Promise.all([robin.settled(), sam.settled()]);
    expect(docs(server)).toHaveLength(1);
    expect(a.grants.length + b.grants.length).toBe(1);
  });

  it('answers two calls for one word on one phone with one write', async () => {
    const { a, robin } = setup();
    const results = await Promise.all([robin.record('sposh', 'word-ring'), robin.record('sposh', 'word-ring')]);
    expect(results).toEqual([{ first: true, confirmed: true }, { first: true, confirmed: true }]);
    await robin.settled();
    expect(a.grants).toHaveLength(1);
  });

  it('writes nothing for words that are not deep finds, or when signed out', async () => {
    const { server, a, robin } = setup();
    for (const raw of ['tide', 'two words', '']) expect(await robin.record(raw, 'word-ring')).toEqual({ first: false, confirmed: false });
    a.setSession({ status: 'signed-out', me: null, space: null });
    expect(await robin.record('sposh', 'word-ring')).toEqual({ first: false, confirmed: false });
    expect(docs(server)).toEqual([]);
  });

  it('queues offline finds once and delivers them later', async () => {
    const { server, a, robin, sam } = setup();
    a.online = false;
    expect(await robin.record('zoaea', 'word-ring')).toEqual({ first: true, confirmed: false });
    expect(await robin.record('zoaea', 'word-ring')).toEqual({ first: true, confirmed: false });
    expect(robin.isKnown('zoaea')).toBe(true);
    expect(robin.snapshot()).toMatchObject({ finds: [], queued: 1 });
    expect(a.storage.get(KEY)).toEqual([{ word: 'zoaea', foundIn: 'word-ring', foundAt: server.clock }]);
    await robin.flush();
    expect(robin.snapshot().queued).toBe(1);

    a.online = true;
    await vi.advanceTimersByTimeAsync(RETRY_MS);
    await robin.settled();
    expect(sam.isKnown('zoaea')).toBe(true);
    expect(robin.snapshot()).toMatchObject({ queued: 0, finds: [{ word: 'zoaea', foundBy: 'm-robin' }] });
    expect(a.storage.get(KEY)).toEqual([]);
    expect(a.grants).toHaveLength(1);
  });

  it('finds the queue again after a reload', async () => {
    const { server, a, robin } = setup();
    a.online = false;
    await robin.record('zoaea', 'word-ring');
    const again = makePhone(server, ROBIN, SAM, a.storage);
    const store = createFindsStore(again.platform, isDeep);
    await store.flush();
    expect(docs(server)).toHaveLength(1);
    expect(store.snapshot().queued).toBe(0);
  });

  it('drops a queued find the partner delivered first', async () => {
    const { server, a, robin, sam } = setup();
    a.online = false;
    await robin.record('zoaea', 'word-ring');
    server.clock += 5;
    await sam.record('zoaea', 'word-hunt');
    a.online = true;
    await robin.flush();
    await robin.settled();
    expect(robin.snapshot()).toMatchObject({ queued: 0, finds: [{ foundBy: 'm-sam', foundIn: 'word-hunt' }] });
    expect(a.grants).toEqual([]);
  });

  it('recognises its own find when only the answer got lost', async () => {
    const { a, robin } = setup();
    a.loseNextAnswer = true;
    expect(await robin.record('zoaea', 'word-ring')).toEqual({ first: true, confirmed: false });
    await robin.flush();
    await robin.settled();
    expect(robin.snapshot().queued).toBe(0);
    expect(a.grants.map((grant) => grant.key)).toEqual(['word-kit:find:zoaea']);
  });

  it('celebrates a milestone once, in Shells while only one partner has found anything', async () => {
    const { a, b, robin, sam } = setup();
    for (let i = 0; i < 24; i++) await robin.record(`find${'abcdefghijklmnopqrstuvwxyz'[i]}`, 'word-ring');
    expect(a.posts).toEqual([]);
    await robin.record('sposh', 'word-ring');
    await robin.record('zoaea', 'word-ring');
    await robin.settled();
    expect(a.grants.filter((grant) => grant.key === 'word-kit:finds:25')).toEqual([expect.objectContaining({ shells: 10 })]);
    expect(a.posts).toHaveLength(1);
    expect(a.posts[0]).toMatchObject({ text: 'tucked deep find number 25 into the Pocket: “sposh”.', together: true, key: 'word-kit:finds:25' });

    await sam.record('sika', 'word-ring');
    await sam.settled();
    expect(b.posts).toEqual([]);
    for (let i = 0; i < 23; i++) await sam.record(`more${'abcdefghijklmnopqrstuvwxyz'[i]}`, 'word-ring');
    await sam.settled();
    expect(b.grants.filter((grant) => grant.key === 'word-kit:finds:50')).toEqual([expect.objectContaining({ pearls: 1 })]);
    expect(b.posts).toHaveLength(1);
  });

  it('never rejects, whatever the server says', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { a, robin } = setup();
    a.platform.db.set = () => Promise.reject(new Error('too large'));
    expect(await robin.record('sposh', 'word-ring')).toEqual({ first: false, confirmed: false });
  });
});
