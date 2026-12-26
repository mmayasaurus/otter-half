// What this phone has already shown of each fight. Local only: the other phone keeps its own.
import type { Env } from './env';

export const PLAYED_KEY = 'rpg-save.played';
const MAX_RUNS = 20;

export interface Played { round: number; exchanges: number }
export type PlayedMarks = ReturnType<typeof createPlayedMarks>;

export function createPlayedMarks(env: Pick<Env, 'device'>) {
  let cache: Record<string, Played> | null = null;
  function all(): Record<string, Played> {
    if (cache) return cache;
    cache = {};
    try {
      const stored: unknown = JSON.parse(env.device.get(PLAYED_KEY) ?? '{}');
      if (stored && typeof stored === 'object' && !Array.isArray(stored)) {
        for (const [id, m] of Object.entries(stored as Record<string, Partial<Played> | null>)) {
          if (m && Number.isInteger(m.round) && Number.isInteger(m.exchanges)) cache[id] = { round: m.round!, exchanges: m.exchanges! };
        }
      }
    } catch {
      cache = {}; // unreadable marks only mean the last exchange is shown once more
    }
    return cache;
  }
  const save = (): void => env.device.set(PLAYED_KEY, JSON.stringify(all()));
  return {
    get: (runId: string): Played => all()[runId] ?? { round: 0, exchanges: 0 },
    set(runId: string, mark: Played): void {
      const next = { ...all() };
      delete next[runId]; // re-added at the end: the oldest is always first
      next[runId] = mark;
      cache = Object.fromEntries(Object.entries(next).slice(-MAX_RUNS));
      save();
    },
    /** Forgets runs that no longer exist. */
    prune(exists: (runId: string) => boolean): void {
      const kept = Object.entries(all()).filter(([id]) => exists(id));
      if (kept.length === Object.keys(all()).length) return;
      cache = Object.fromEntries(kept);
      save();
    },
  };
}
