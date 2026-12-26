// What I have already been shown: rpg-hub.seen/{memberId}, private to its member (spec 4.9, 5).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError, ConflictError, OfflineError, db, now, useConnection, useDoc, useMe } from '@/core/sdk';
import type { Id } from '@/kits/rpg-engine';
import { COLLECTIONS } from '@/kits/rpg-save';
import { firstSight } from './derive';
import type { SeenDoc } from './derive';

export const SEEN = 'rpg-hub.seen';

export interface SeenApi {
  seen: SeenDoc;
  /** The document is here. Until then nothing old may be celebrated, because another phone of mine may have done so. */
  settled: boolean;
  /** Nothing is known so far and an answer is on its way. */
  asking: boolean;
  /** The function form reads the newest document, for arrays (a merge replaces them whole). */
  patch(p: Partial<SeenDoc> | ((now: SeenDoc) => Partial<SeenDoc>)): void;
}

/** `party` is null while the campaign is still being read. Mount it once per screen. */
export function useSeen(party: { level: number; linesTied: readonly Id[] } | null): SeenApi {
  const meId = useMe().id;
  const { online } = useConnection();
  const { data, loading } = useDoc<SeenDoc>(SEEN, meId);
  /** What I did before the document existed: kept here, written along with it. */
  const [early, setEarly] = useState<Partial<SeenDoc>>({});
  const [asked, setAsked] = useState(false);
  const openedAt = useRef(0);
  openedAt.current ||= now();

  const level = party?.level ?? 1;
  const linesTied = party?.linesTied;
  const fresh = useMemo<SeenDoc>(
    () => ({ ...firstSight({ level, linesTied: linesTied ?? [], now: openedAt.current }), ...early }), [level, linesTied, early],
  );
  const wanted = useRef(fresh);
  wanted.current = fresh;

  const needed = !loading && !data && party !== null && online;
  useEffect(() => {
    if (!needed) return;
    let live = true;
    // only the server knows whether another phone of mine was here first; `ifRev: 0` leaves its document alone
    void Promise.all([SEEN, COLLECTIONS.campaign, COLLECTIONS.heroes].map((coll) => db.load(coll))).then(async () => {
      await new Promise((done) => setTimeout(done, 0)); // what just arrived has to reach `wanted` first
      if (live && !db.get(SEEN, meId)) await db.set<SeenDoc>(SEEN, meId, wanted.current, { private: true, ifRev: 0 });
    }).catch((err: unknown) => {
      if (!(err instanceof ConflictError || err instanceof OfflineError || err instanceof ApiError)) throw err;
    }).finally(() => { if (live) setAsked(true); });
    return () => { live = false; };
  }, [needed, meId]);

  const exists = data !== undefined;
  useEffect(() => {
    if (!exists || Object.keys(early).length === 0) return;
    void db.merge<SeenDoc>(SEEN, meId, early);
    setEarly({});
  }, [exists, early, meId]);

  const patch = useCallback<SeenApi['patch']>((p) => {
    const stored = db.get<SeenDoc>(SEEN, meId)?.data;
    if (stored) void db.merge<SeenDoc>(SEEN, meId, typeof p === 'function' ? p(stored) : p);
    else setEarly((was) => ({ ...was, ...(typeof p === 'function' ? p({ ...wanted.current, ...was }) : p) }));
  }, [meId]);

  return useMemo(() => ({
    seen: data ? { ...fresh, ...data, ...early } : fresh, settled: exists, asking: !exists && (loading || (online && !asked)), patch,
  }), [data, fresh, early, exists, loading, online, asked, patch]);
}
