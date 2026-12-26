// What this phone has already shown of each fight. Local only: the other phone keeps its own.
import { DAY_MS } from './constants';
import type { Env } from './env';
import type { SealOpts } from './types';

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

export const DRAFTS_KEY = 'rpg-save.drafts';

/** A half-made answer on its way through a reload. */
export interface KeptDraft { ctx: string; memberId: string; o: SealOpts; payload: unknown; at: number }

/**
 * The data layer stores its queue a moment later, and a page that is going away has no such moment. So what is still being
 * written is put here at once, and taken out again by the next start.
 */
export function createKeptDrafts(env: Pick<Env, 'device' | 'now'>) {
  return {
    put(drafts: KeptDraft[]): void {
      if (drafts.length) env.device.set(DRAFTS_KEY, JSON.stringify(drafts));
    },
    /** Hands out this member's drafts of the last day and forgets all of them. */
    take(memberId: string): KeptDraft[] {
      const text = env.device.get(DRAFTS_KEY);
      if (!text) return [];
      env.device.set(DRAFTS_KEY, '');
      try {
        const kept = JSON.parse(text) as KeptDraft[];
        return kept.filter((d) => d.memberId === memberId && typeof d.ctx === 'string' && d.payload !== undefined && env.now() - d.at < DAY_MS);
      } catch {
        return []; // unreadable: the last saved draft stands
      }
    },
  };
}
