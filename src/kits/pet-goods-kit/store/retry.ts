// "Do it when the signal is back", for everything that got no answer.
import type { GoodsDeps } from './deps';

/** How often something that got no answer is tried again while there seems to be a signal. */
export const RETRY_MS = 5_000;

export type WhenBack = (what: string, job: () => Promise<unknown>) => void;

/**
 * Runs `job` once when the signal is back; asking twice for the same thing waits once. The signal may have returned
 * while the failing request was still running out of time, or never have looked gone at all, so listening for the
 * change is not enough: a slow tick looks as well.
 */
export function makeWhenBack(d: GoodsDeps): WhenBack {
  const waiting = new Set<string>();
  return (what, job) => {
    if (waiting.has(what)) return;
    waiting.add(what);
    const go = (): void => {
      stop();
      clearInterval(tick);
      waiting.delete(what);
      job().catch((e: unknown) => d.report(what, e));
    };
    const stop = d.onOnline(go);
    const tick = setInterval(() => { if (d.online()) go(); }, RETRY_MS);
  };
}

export const pause = (ms: number): Promise<void> => new Promise((resolve) => { setTimeout(resolve, ms); });
