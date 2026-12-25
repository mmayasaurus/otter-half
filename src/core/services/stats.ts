// Per-feature play statistics and head-to-head records.
//
// Documents
//   core.stats/<memberId>.<featureId>             StatsData — written only by that member
//   core.statkeys.<YYYY-MM>/<memberId>.<key>      { key, feature, at } — plays recorded with a `key`
import { useMemo } from 'react';
import { db, now, useCollection, useSession } from '@/core/sdk';
import type { BatchOp, Json } from '@/core/sdk';
import { day } from './clock';
import { addMonths } from './day';
import { ownedId } from './ids';
import { emptyStats, headToHead, normalizeStats, planRecord, recentlyPlayed } from './stats.logic';
import type { HeadToHead, PlayRecord, RecentPlay, StatsData } from './stats.logic';
import * as who from './who';

const STATS = 'core.stats';
const keyShard = (month: string): string => `core.statkeys.${month}`;

export interface FeatureStats {
  /** My numbers for this feature (zeros until I have played). */
  me: StatsData;
  /** My partner's numbers (zeros until they have played, or while there is no partner). */
  partner: StatsData;
  /** Games against each other. */
  h2h: HeadToHead;
  loading: boolean;
}

function statsId(memberId: string, feature: string): string {
  return ownedId(memberId, `stats|${feature}`);
}

async function loadQuietly(coll: string): Promise<void> {
  try {
    await db.load(coll);
  } catch {
    /* offline with a cold cache: carry on with what is there */
  }
}

function read(memberId: string | null | undefined, feature: string): StatsData {
  if (!memberId) return emptyStats('', feature);
  return normalizeStats(db.get(STATS, statsId(memberId, feature))?.data, memberId, feature);
}

const recording = new Set<string>();

/** Resolves true when the play was counted, false when its `key` had been recorded before. */
async function record(feature: string, rec: PlayRecord = {}): Promise<boolean> {
  const member = who.me();
  if (typeof feature !== 'string' || !feature) throw new Error('stats.record needs a feature id');
  await loadQuietly(STATS);
  const at = now();
  const ops: BatchOp[] = [];

  const key = typeof rec.key === 'string' && rec.key.trim() ? rec.key.trim() : null;
  let claimId: string | null = null;
  if (key) {
    claimId = ownedId(member.id, `${feature}|${key}`);
    if (recording.has(claimId)) return false;
    recording.add(claimId);
    const month = day.monthKey(at);
    const shards = [keyShard(month), keyShard(addMonths(month, -1))];
    await Promise.all(shards.map(loadQuietly));
    if (shards.some((coll) => db.get(coll, claimId as string))) {
      recording.delete(claimId);
      return false;
    }
    ops.push({ op: 'set', coll: shards[0], id: claimId, data: { key, feature, at } });
  }

  try {
    const id = statsId(member.id, feature);
    const plan = planRecord(read(member.id, feature), rec, at);
    ops.push({ op: 'merge', coll: STATS, id, patch: plan.patch as Json });
    for (const [field, by] of plan.incs) ops.push({ op: 'inc', coll: STATS, id, field, by });
    await db.batch(ops);
    return true;
  } finally {
    if (claimId) recording.delete(claimId);
  }
}

export const stats = {
  /**
   * Count one play of `feature` for the signed-in member. Each phone records its own side of a game.
   * Works offline. Pass `key` (e.g. the match id) to make sure a play is counted once.
   */
  record,
  /** The numbers as this phone knows them right now (for code outside React). */
  get(feature: string): Omit<FeatureStats, 'loading'> {
    const mine = read(who.meOrNull()?.id, feature);
    const theirs = read(who.partner()?.id, feature);
    return { me: mine, partner: theirs, h2h: headToHead(mine, theirs) };
  },
  /** Features either partner played lately, most recent first. */
  recent(limit = 6): RecentPlay[] {
    const docs = db.list<StatsData>(STATS).map((doc) => normalizeStats(doc.data));
    return recentlyPlayed(docs, who.meOrNull()?.id ?? '', limit);
  },
};

/** Live numbers for one feature: mine, my partner's, and our head-to-head. */
export function useStats(feature: string): FeatureStats {
  const session = useSession();
  const { docs, loading } = useCollection<StatsData>(STATS);
  const meId = session.me?.id ?? null;
  const partnerId = session.partner?.id ?? null;
  return useMemo(() => {
    const find = (memberId: string | null): StatsData => {
      if (!memberId) return emptyStats('', feature);
      const id = statsId(memberId, feature);
      return normalizeStats(docs.find((doc) => doc.id === id)?.data, memberId, feature);
    };
    const mine = find(meId);
    const theirs = find(partnerId);
    return { me: mine, partner: theirs, h2h: headToHead(mine, theirs), loading };
  }, [docs, loading, feature, meId, partnerId]);
}

/** Features either partner played lately, most recent first — for a "jump back in" row on Home. */
export function useRecentlyPlayed(limit = 6): RecentPlay[] {
  const meId = useSession().me?.id ?? '';
  const { docs } = useCollection<StatsData>(STATS);
  return useMemo(
    () => recentlyPlayed(docs.map((doc) => normalizeStats(doc.data)), meId, limit),
    [docs, meId, limit],
  );
}
