// Two phones against rpg-save's fake server, for book.test.ts. Imported by tests only.
import { ConflictError } from '@/core/sdk';
import type { Doc, Json } from '@/core/sdk';
import { createFakeServer, seedCampaign } from '@/kits/rpg-save/testing';
import type { FakeServer, TestKit } from '@/kits/rpg-save/testing';
import type { ContentIndex } from '@/kits/rpg-engine';
import { createBook } from './book';
import type { Book, BookDb, BookEnv } from './book';

/** `db.update` for the fake client, with the retries of the real one. */
export function bookDb(kit: TestKit): BookDb {
  const { db } = kit.client;
  return {
    get: <T,>(coll: string, id: string) => db.get<T>(coll, id), load: (coll) => db.load(coll), merge: (coll, id, patch, opts) => db.merge(coll, id, patch, opts),
    async update<T>(coll: string, id: string, fn: (cur: T | undefined) => T | null | undefined): Promise<Doc<T> | undefined> {
      await db.load(coll);
      for (let i = 0; ; i++) {
        const cur = db.get<T>(coll, id);
        const next = fn(cur ? (JSON.parse(JSON.stringify(cur.data)) as T) : undefined);
        if (next === undefined || next === null) return cur;
        try {
          await db.set(coll, id, JSON.parse(JSON.stringify(next)) as Json, { ifRev: cur?.rev ?? 0 });
          return db.get<T>(coll, id);
        } catch (err) {
          if (!(err instanceof ConflictError) || i > 5) throw err;
        }
      }
    },
  };
}

export interface Phone { kit: TestKit; book: Book; env: BookEnv; bumps: string[] }
export function phone(kit: TestKit, wrap: (env: BookEnv) => BookEnv = (e) => e): Phone {
  const bumps: string[] = [];
  const env = wrap({ db: bookDb(kit), rpg: kit.rpg, moments: { bump: (stat) => void bumps.push(stat) }, now: () => kit.client.env.now() });
  return { kit, book: createBook(env), env, bumps };
}
export function twoPhones(content: ContentIndex, o: { heroes?: 1 | 2 } = {}): { server: FakeServer; a: Phone; b: Phone } {
  const server = createFakeServer();
  const { a, b } = seedCampaign(server, { content, ...o });
  return { server, a: phone(a), b: phone(b) };
}

/** Throws at the n-th call to the outside, before it happens or just after it got through. */
export function faultAt(n: number, when: 'before' | 'after'): { wrap(env: BookEnv): BookEnv; calls(): number } {
  let count = 0;
  const guard = <A extends unknown[], R>(fn: (...a: A) => Promise<R>) => async (...a: A): Promise<R> => {
    const hit = ++count === n;
    if (hit && when === 'before') throw new Error('the app was closed');
    const out = await fn(...a);
    if (hit) throw new Error('the app was closed');
    return out;
  };
  return {
    calls: () => count,
    wrap: ({ db, rpg, ...rest }) => ({
      ...rest,
      db: { ...db, update: guard(db.update) as BookDb['update'], merge: guard(db.merge) },
      rpg: { passSway: guard(rpg.passSway), finishRun: guard(rpg.finishRun), patchRun: guard(rpg.patchRun), grant: guard(rpg.grant), setFlag: guard(rpg.setFlag), nameStar: guard(rpg.nameStar) },
    }),
  };
}
