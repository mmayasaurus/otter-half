// The week's featured pair. Rendezvous hashing over the Raft id and the UTC week: both phones agree without a document.
import { hash32, raftWeek } from './seed';
import type { Featured, HubFeature } from './types';

const WEEK_MS = 7 * 86_400_000;

function ranked(pool: readonly HubFeature[], raftId: string, week: string): string[] {
  return pool
    .map((f) => ({ id: f.id, score: hash32(`${raftId}|${week}|${f.id}`) }))
    .sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1))
    .map((x) => x.id);
}

export function featuredFor(serverMs: number, raftId: string, all: readonly HubFeature[]): Featured {
  const week = raftWeek(serverMs);
  const before = raftWeek(serverMs - WEEK_MS);
  const eligible = all.filter((f) => f.listed && f.featurable && f.contentTier !== 'spicy');
  const slot = (pool: HubFeature[]): string | null => {
    const order = ranked(pool, raftId, week);
    const last = pool.length >= 3 ? ranked(pool, raftId, before)[0] : undefined;
    return order.find((id) => id !== last) ?? null;
  };
  return {
    week,
    game: slot(eligible.filter((f) => f.pillar === 'play')),
    together: slot(eligible.filter((f) => f.pillar === 'together' || f.pillar === 'cove')),
  };
}
