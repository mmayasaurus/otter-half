// Loading a collection before a write that depends on what is already there.
import { db } from '@/core/sdk';

/** Longest a service call waits for the server before carrying on with what this phone has cached. */
const LOAD_LIMIT_MS = 3000;

/**
 * Bring a collection up to date, but never fail and never hang: offline or on a stalled network the caller
 * carries on with the local cache.
 */
export async function loadQuietly(coll: string): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, LOAD_LIMIT_MS);
  });
  try {
    await Promise.race([db.load(coll), limit]);
  } catch {
    /* offline with a cold cache: carry on with what is there */
  } finally {
    clearTimeout(timer);
  }
}
