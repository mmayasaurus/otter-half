// Claiming words. One queue for the whole module, so a word found offline still reaches yesterday's ring from
// whatever screen is open when the connection returns.
import { ConflictError, OfflineError, db, session } from '@/core/sdk';
import { foundColl } from '../config';
import { addPending, readPending, settlePending } from '../logic/pending';
import type { FoundDoc } from '../types';
import { dropLocal, localIds, readLocal, writeLocal } from './local';

export type ClaimOutcome = 'confirmed' | 'beaten' | 'waiting' | 'failed';
export interface ClaimEvent {
  ringKey: string;
  find: FoundDoc;
  outcome: ClaimOutcome;
}

const EMPTY: readonly FoundDoc[] = [];
let lists = new Map<string, readonly FoundDoc[]>();
const loads = new Map<string, Promise<void>>();
const changed = new Set<() => void>();
const heard = new Set<(event: ClaimEvent) => void>();
const flying = new Set<string>();

/** Lists are held per member: signing in as someone else on this phone starts clean. */
const slot = (ringKey: string): string => `${session.get().me?.id ?? ''}|${ringKey}`;

function put(ringKey: string, next: readonly FoundDoc[]): void {
  lists = new Map(lists).set(slot(ringKey), next);
  changed.forEach((fn) => fn());
  void (next.length ? writeLocal('pending', ringKey, next) : dropLocal('pending', ringKey));
}

export const claims = {
  pending: (ringKey: string): readonly FoundDoc[] => lists.get(slot(ringKey)) ?? EMPTY,
  subscribe(fn: () => void): () => void {
    changed.add(fn);
    return () => void changed.delete(fn);
  },
  /** Told about every claim that settles, also those retried later. */
  onSettled(fn: (event: ClaimEvent) => void): () => void {
    heard.add(fn);
    return () => void heard.delete(fn);
  },
  load(ringKey: string): Promise<void> {
    const id = slot(ringKey);
    let job = loads.get(id);
    if (!job) {
      job = readLocal<unknown>('pending', ringKey).then((saved) => {
        const stored = readPending(saved);
        if (stored.length) put(ringKey, stored.reduce(addPending, [...claims.pending(ringKey)]));
      });
      loads.set(id, job);
    }
    return job;
  },
  async add(ringKey: string, find: FoundDoc): Promise<ClaimOutcome> {
    put(ringKey, addPending(claims.pending(ringKey), find));
    return attempt(ringKey, find);
  },
  /** Everything still waiting on this phone, oldest first, ring by ring. */
  async flush(): Promise<void> {
    const me = session.get().me?.id;
    for (const ringKey of await localIds('pending')) {
      await claims.load(ringKey);
      for (const find of claims.pending(ringKey)) {
        if (find.by !== me) continue;
        if ((await attempt(ringKey, find)) === 'waiting') return; // still offline: the next reconnect tries again
      }
    }
  },
};

async function attempt(ringKey: string, find: FoundDoc): Promise<ClaimOutcome> {
  const id = `${slot(ringKey)}|${find.w}`;
  if (flying.has(id)) return 'waiting';
  flying.add(id);
  const coll = foundColl(ringKey);
  let outcome: ClaimOutcome = 'confirmed';
  try {
    await db.set(coll, find.w, find, { ifRev: 0 });
  } catch (error) {
    if (error instanceof OfflineError) outcome = 'waiting';
    // My own earlier attempt may have arrived although its answer did not: then the word is mine after all.
    else if (error instanceof ConflictError) outcome = db.get<FoundDoc>(coll, find.w)?.data.by === find.by ? 'confirmed' : 'beaten';
    else {
      outcome = 'failed';
      console.warn(`word-anemone: "${find.w}" could not be claimed`, error);
    }
  } finally {
    flying.delete(id);
  }
  if (outcome !== 'waiting') put(ringKey, settlePending(claims.pending(ringKey), find.w));
  heard.forEach((fn) => fn({ ringKey, find, outcome }));
  return outcome;
}
