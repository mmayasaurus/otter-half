// Deep finds: each obscure word is kept once per Raft, with the name of whoever reached the server first.
// Finds made offline wait in a device-local queue. The rules live in finds-core.ts.
import { ConflictError, OfflineError } from '@/core/sdk';
import { link } from '@/core/nav';
import { enqueue, milestoneReward, milestonesDue, readFind, readQueue } from './finds-core';
import type { QueuedFind } from './finds-core';
import { normalizeWord } from './normalize';
import { extra } from './platform';
import type { Platform } from './platform';
import type { DeepFind, Word } from './types';

export const FINDS_COLL = 'word-kit.finds';
/** How often a phone with queued finds tries again by itself. */
export const RETRY_MS = 20_000;

export interface FindsSnapshot {
  /** Newest first. */
  finds: DeepFind[];
  queued: number;
}

export interface FindsStore {
  start(): void;
  subscribe(cb: () => void): () => void;
  snapshot(): FindsSnapshot;
  isKnown(word: Word): boolean;
  /** Never rejects: callers do not wait for it. */
  record(raw: string, moduleId: string): Promise<{ first: boolean; confirmed: boolean }>;
  /** Delivers queued finds. One run at a time; stops quietly when the server cannot be reached. */
  flush(): Promise<void>;
  settled(): Promise<void>;
}

type Outcome = 'created' | 'taken' | 'offline';

export function createFindsStore(p: Platform, isDeepFind: (word: Word) => boolean): FindsStore {
  let current: FindsSnapshot = { finds: [], queued: 0 };
  let queue: QueuedFind[] = [];
  let started = false;
  let identity = '';
  let queueReady: Promise<void> = Promise.resolve();
  let flushing: Promise<void> | null = null;
  let retry: ReturnType<typeof setTimeout> | null = null;
  const handled = new Set<number>();
  const inFlight = new Map<Word, Promise<{ first: boolean; confirmed: boolean }>>();
  const subscribers = new Set<() => void>();
  const extras = new Set<Promise<void>>();

  const later = (what: string, run: () => Promise<unknown>): void => {
    const job = extra(what, run).finally(() => extras.delete(job));
    extras.add(job);
  };

  const refresh = (): void => {
    const finds = p.db
      .list(FINDS_COLL)
      .map((doc) => readFind(doc.id, doc.data, doc.createdBy))
      .filter((find): find is DeepFind => find !== null)
      .sort((a, b) => b.foundAt - a.foundAt || (a.word < b.word ? -1 : 1));
    current = { finds, queued: queue.length };
    for (const cb of [...subscribers]) cb();
  };

  const queueKey = (id: string): string => `word-kit:pending-finds:${id}`;
  const saveQueue = async (next: QueuedFind[]): Promise<void> => {
    queue = next;
    refresh();
    await extra('saving the queued finds', () => p.local.set(queueKey(identity), next));
  };

  const bind = (): void => {
    const { status, space, me } = p.session.get();
    const next = status === 'ready' && space && me ? `${space.id}:${me.id}` : '';
    if (next === identity) return;
    identity = next;
    queue = [];
    handled.clear();
    refresh();
    if (!next) return;
    queueReady = extra('reading the queued finds', async () => {
      const stored = readQueue(await p.local.get(queueKey(next)));
      if (identity !== next) return;
      queue = stored;
      refresh();
    });
    void extra('loading the deep finds', () => p.db.load(FINDS_COLL));
  };

  const start = (): void => {
    if (started) return;
    started = true;
    p.db.subscribe(FINDS_COLL, refresh);
    p.session.subscribe(bind);
    if (typeof window !== 'undefined') window.addEventListener('online', () => void flush());
    bind();
  };

  const celebrateMilestones = (word: Word, moduleId: string): void => {
    const confirmed = p.db.list(FINDS_COLL).filter((doc) => !doc.pending);
    const finders = new Set(confirmed.map((doc) => readFind(doc.id, doc.data, doc.createdBy)?.foundBy));
    for (const m of milestonesDue(confirmed.length, handled)) {
      handled.add(m);
      const key = `word-kit:finds:${m}`;
      later(`the reward for ${m} deep finds`, async () => {
        const receipt = await p.rewards.grant({
          feature: moduleId, reason: `${m} deep finds`, ...milestoneReward(m, finders.size > 1), key,
        });
        // An earlier session or the other phone already celebrated this one.
        if (receipt.duplicate) return;
        await p.activity.post({
          feature: moduleId,
          text: `tucked deep find number ${m} into the Pocket: “${word}”.`,
          icon: '🫧',
          link: link('word-pocket', '/'),
          together: true,
          key,
        });
      });
    }
  };

  /** Creates the document unless it exists. Rewards are keyed, so a repeated success can never pay twice. */
  const create = async (find: QueuedFind, me: string): Promise<Outcome> => {
    try {
      await p.db.set(FINDS_COLL, find.word, { word: find.word, foundBy: me, foundIn: find.foundIn, foundAt: find.foundAt }, { ifRev: 0 });
    } catch (error) {
      if (error instanceof OfflineError) return 'offline';
      if (!(error instanceof ConflictError)) throw error;
      // "Offline" can also mean that an answer got lost: then the document that blocks us is our own.
      const doc = p.db.get(FINDS_COLL, find.word);
      const existing = doc && readFind(doc.id, doc.data, doc.createdBy);
      if (!existing || existing.foundBy !== me || existing.foundAt !== find.foundAt) return 'taken';
    }
    later('the deep-find reward', () =>
      p.rewards.grant({ feature: find.foundIn, reason: 'Found a rare word', shells: 2, xp: 1, key: `word-kit:find:${find.word}` }),
    );
    celebrateMilestones(find.word, find.foundIn);
    return 'created';
  };

  const scheduleRetry = (): void => {
    if (retry !== null || queue.length === 0) return;
    retry = setTimeout(() => {
      retry = null;
      void flush();
    }, RETRY_MS);
  };

  const runFlush = async (): Promise<void> => {
    await queueReady;
    const owner = identity;
    const me = p.session.get().me?.id;
    if (!owner || !me || queue.length === 0) return;
    await p.db.load(FINDS_COLL);
    for (const find of [...queue]) {
      if (identity !== owner) return;
      if ((await create(find, me)) === 'offline') break;
      if (identity !== owner) return;
      await saveQueue(queue.filter((item) => item.word !== find.word));
    }
  };

  const flush = (): Promise<void> => {
    start();
    flushing ??= extra('delivering queued finds', runFlush).finally(() => {
      flushing = null;
      scheduleRetry();
    });
    return flushing;
  };

  const recordNow = async (word: Word, moduleId: string): Promise<{ first: boolean; confirmed: boolean }> => {
    await Promise.all([queueReady, p.db.load(FINDS_COLL)]);
    const me = p.session.get().me?.id;
    if (!me) return { first: false, confirmed: false };
    if (p.db.get(FINDS_COLL, word)) return { first: false, confirmed: true };
    if (queue.some((item) => item.word === word)) return { first: true, confirmed: false };

    const find: QueuedFind = { word, foundIn: moduleId, foundAt: p.now() };
    const owner = identity;
    const outcome = await create(find, me);
    if (outcome === 'offline') {
      const next = identity === owner ? enqueue(queue, find) : null;
      if (!next) return { first: false, confirmed: false };
      await saveQueue(next);
      scheduleRetry();
      return { first: true, confirmed: false };
    }
    void flush();
    return { first: outcome === 'created', confirmed: true };
  };

  return {
    start,
    subscribe(cb) {
      subscribers.add(cb);
      return () => {
        subscribers.delete(cb);
      };
    },
    snapshot: () => current,
    isKnown: (word) => queue.some((item) => item.word === word) || p.db.get(FINDS_COLL, word) !== undefined,
    async record(raw, moduleId) {
      start();
      const word = normalizeWord(raw);
      if (word === null || !isDeepFind(word) || !identity) return { first: false, confirmed: false };
      const running = inFlight.get(word);
      if (running) return running;
      const job = recordNow(word, moduleId)
        .catch((error: unknown) => {
          console.warn(`[word-kit] the deep find "${word}" could not be kept`, error);
          return { first: false, confirmed: false };
        })
        .finally(() => inFlight.delete(word));
      inFlight.set(word, job);
      return job;
    },
    flush,
    async settled() {
      if (flushing) await flushing;
      while (extras.size) await Promise.all(extras);
    },
  };
}
