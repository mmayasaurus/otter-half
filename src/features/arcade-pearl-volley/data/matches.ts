// The "Recent matches" list (spec 5.2): one document per finished or interrupted match, the same on both phones.
import { db, now } from '@/core/sdk';
import { KEEP_MATCHES } from '../logic/tuning';

export const MATCHES = 'arcade-pearl-volley.matches';

export interface MatchDoc {
  mode: 'sofa' | 'live';
  status: 'finished' | 'unfinished';
  score: Record<string, number>;
  /** null when unfinished. */
  winner: string | null;
  longest: number;
  at: number;
}

export function isMatchDoc(raw: unknown): raw is MatchDoc {
  if (typeof raw !== 'object' || raw === null) return false;
  const d = raw as Partial<MatchDoc>;
  return (d.mode === 'sofa' || d.mode === 'live') && (d.status === 'finished' || d.status === 'unfinished')
    && typeof d.score === 'object' && d.score !== null && typeof d.at === 'number';
}

/** Ids of everything beyond the newest few. */
export function surplus(docs: ReadonlyArray<{ id: string; at: number }>, keep: number = KEEP_MATCHES): string[] {
  return [...docs].sort((a, b) => b.at - a.at || (a.id < b.id ? -1 : 1)).slice(keep).map((d) => d.id);
}

/** Write a match down. A finished one is never replaced by the same match reported as unfinished. */
export async function keepMatch(key: string, match: Omit<MatchDoc, 'at'>): Promise<void> {
  await db.load(MATCHES);
  if (match.status === 'unfinished' && db.get<MatchDoc>(MATCHES, key)?.data?.status === 'finished') return;
  await db.set(MATCHES, key, { ...match, at: now() });
  const docs = db.list<MatchDoc>(MATCHES).map((d) => ({ id: d.id, at: d.data?.at ?? 0 }));
  await Promise.all(surplus(docs).map((id) => db.del(MATCHES, id)));
}
