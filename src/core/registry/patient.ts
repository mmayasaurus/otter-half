// Code that arrives late. A lazy part whose file cannot be fetched is not broken: the phone has lost its signal, or the
// request was dropped. React.lazy remembers the first failure for good, so the trying again has to happen underneath it.

/** A dynamic import that failed to download (offline, or the file belongs to an older deploy). */
export function isChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? `${error.name} ${error.message}` : String(error);
  return /dynamically imported module|Importing a module script failed|ChunkLoadError|error loading dynamically|Unable to preload CSS|Failed to fetch/i.test(message);
}

const WAITS = [1_000, 3_000, 10_000, 30_000];

/** Resolves after `ms`, or at once when the phone comes back online. */
function pause(ms: number): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      window.removeEventListener('online', done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    window.addEventListener('online', done);
  });
}

/**
 * The same loader, but a failed download is tried again: for as long as the phone is offline, and four times while it
 * claims to be online. Everything else (the code itself throws) fails at once.
 */
export function patient<T>(load: () => Promise<T>): () => Promise<T> {
  return async () => {
    for (let tries = 0; ; ) {
      try {
        return await load();
      } catch (error) {
        const online = navigator.onLine !== false;
        if (!isChunkLoadError(error) || (online && tries >= WAITS.length)) throw error;
        await pause(WAITS[Math.min(tries, WAITS.length - 1)]);
        if (online) tries++;
      }
    }
  };
}
