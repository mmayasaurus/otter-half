// When I was last in the den, in a private document, and the stretches I was away for (spec 4.8).
import { useEffect, useState } from 'react';
import { db, now } from '@/core/sdk';
import { entryGap, type Away } from '../logic/flags';
import type { MeDoc, MemberId } from '../types';

const MINE = 'pet-holt.me';

/** A visit survives a quick unmount and remount (React's development double mount, a crash screen retry). */
let visit: { of: MemberId; gaps: Away[]; ending: ReturnType<typeof setTimeout> | null } | null = null;

const remember = (me: MemberId) => {
  void db.merge(MINE, me, { seenAt: now() }, { private: true }).catch((error: unknown) => console.warn('[pet-holt] the visit was not noted', error));
};

export function useAway(me: MemberId): readonly Away[] {
  const [gaps, setGaps] = useState<readonly Away[]>(visit?.of === me ? visit.gaps : []);
  useEffect(() => {
    let alive = true;
    const started = now();
    if (visit?.ending) { clearTimeout(visit.ending); visit.ending = null; }
    if (visit?.of !== me) visit = null;
    // Nothing is written before the first read: an empty answer that only means "not loaded" would swallow every flag.
    void (visit ? Promise.resolve() : db.load(MINE)).then(() => {
      if (!alive) return;
      visit ??= { of: me, gaps: [entryGap(db.get<MeDoc>(MINE, me)?.data.seenAt ?? 0, started)], ending: null };
      setGaps(visit.gaps);
    }, (error: unknown) => console.warn('[pet-holt] the last visit is not readable yet', error));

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
      document.removeEventListener('visibilitychange', onVisibility);
      const current = visit;
      if (current) current.ending = setTimeout(() => { if (visit === current) visit = null; remember(me); }, 60);
    };
  }, [me]);
  return gaps;
}
