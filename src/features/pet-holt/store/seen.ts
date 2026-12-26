// When I was last in the den, in a private document, and the stretches I was away for (spec 4.8).
import { useEffect, useState } from 'react';
import { getPref, setPref } from '@/core/prefs';
import { connection, db, now } from '@/core/sdk';
import { entryGap, type Away } from '../logic/flags';
import type { MeDoc, MemberId } from '../types';

const MINE = 'pet-holt.me';

/** A visit survives a quick unmount and remount (React's development double mount, a crash screen retry). */
let visit: { of: MemberId; gaps: Away[]; ending: ReturnType<typeof setTimeout> | null } | null = null;

/** A page that is being closed may not get its last write out, so this phone keeps the time as well. */
const seenHere = (me: MemberId) => `pet-holt.seen.${me}`;
const remember = (me: MemberId) => {
  setPref(seenHere(me), now());
  void db.merge(MINE, me, { seenAt: now() }, { private: true }).catch((error: unknown) => console.warn('[pet-holt] the visit was not noted', error));
};

/**
 * When I was last here, 0 for a first visit, or null while nobody can tell: a phone that has never opened the den and
 * is at sea has an empty cache, which is not the same thing.
 */
async function lastSeen(me: MemberId): Promise<number | null> {
  await db.load(MINE);
  const here = getPref(seenHere(me), 0);
  const read = () => db.get<MeDoc>(MINE, me)?.data?.seenAt;
  const seen = read();
  if (seen !== undefined) return Math.max(seen, here);
  if (here) return here;
  return await db.refresh(MINE) ? read() ?? 0 : null;
}

export function useAway(me: MemberId): readonly Away[] {
  const [gaps, setGaps] = useState<readonly Away[]>(visit?.of === me ? visit.gaps : []);
  useEffect(() => {
    let alive = true;
    const started = now();
    if (visit?.ending) { clearTimeout(visit.ending); visit.ending = null; }
    if (visit?.of !== me) visit = null;
    // Nothing is written before the first read: an empty answer that only means "not loaded" would swallow every flag.
    let asking = false;
    const ask = () => {
      if (visit) { setGaps(visit.gaps); return; }
      if (asking) return;
      asking = true;
      void lastSeen(me).then((seen) => {
        asking = false;
        if (!alive || seen === null) return;
        visit ??= { of: me, gaps: [entryGap(seen, started)], ending: null };
        // a first visit leaves its mark at once: should the one on leaving get lost, the next visit still has a before
        if (seen === 0) remember(me);
        setGaps(visit.gaps);
      }, (error: unknown) => { asking = false; console.warn('[pet-holt] the last visit is not readable yet', error); });
    };
    ask();
    const offConnection = connection.subscribe(() => { if (alive && !visit && connection.get().online) ask(); });

    let hiddenAt = 0;
    const onVisibility = () => {
      if (!visit) return;
      if (document.visibilityState === 'hidden') {
        hiddenAt = now();
        remember(me);
      } else if (hiddenAt) {
        visit.gaps = [...visit.gaps, { from: hiddenAt, to: now() }];
        hiddenAt = 0;
        setGaps(visit.gaps);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      alive = false;
      offConnection();
      document.removeEventListener('visibilitychange', onVisibility);
      const current = visit;
      if (current) current.ending = setTimeout(() => { if (visit === current) visit = null; remember(me); }, 60);
    };
  }, [me]);
  return gaps;
}
