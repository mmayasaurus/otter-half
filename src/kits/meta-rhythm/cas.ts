// Compare-and-set with retries, reported as a value instead of an exception.
import { ApiError, ConflictError, OfflineError, db } from './platform';
import { RHYTHM } from './config';

export type CasResult<T> =
  | { ok: true; changed: boolean; value: T | undefined }
  | { ok: false; reason: 'conflict' | 'offline' | 'refused' };

/** Thrown inside the updater to leave the document alone. */
class Unchanged extends Error {}

/**
 * Read, change, compare-and-set; re-reads and tries again on a conflict (at most `RHYTHM.casTries` tries).
 * `fn` must be pure and returns the next value, or `undefined` for "nothing to change".
 */
export async function casUpdate<T>(coll: string, id: string, fn: (cur: T | undefined) => T | undefined): Promise<CasResult<T>> {
  let tries = 0;
  let current: T | undefined;
  try {
    const doc = await db.update<T>(coll, id, (cur) => {
      current = cur;
      if (++tries > RHYTHM.casTries) throw new ConflictError();
      const next = fn(cur);
      if (next === undefined || next === cur) throw new Unchanged();
      return next;
    });
    return { ok: true, changed: true, value: doc?.data };
  } catch (err) {
    if (err instanceof Unchanged) return { ok: true, changed: false, value: current };
    if (err instanceof ConflictError) return { ok: false, reason: 'conflict' };
    if (err instanceof OfflineError) return { ok: false, reason: 'offline' };
    if (err instanceof ApiError) {
      console.warn(`[meta-rhythm] ${coll}/${id} was refused; it will be tried again`, err);
      return { ok: false, reason: 'refused' };
    }
    throw err;
  }
}
