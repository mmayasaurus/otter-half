// When I was last in the den, kept privately, and the stretches I was away for (spec 4.8).
import { useEffect, useState } from 'react';
import { db, now } from '@/core/sdk';
import { settings } from '@/core/services';
import { entryGap, type Away } from '../logic/flags';

const KEY = 'pet-holt.seenAt';
const SETTINGS_COLLECTION = 'core.mysettings';

/** A visit survives a quick unmount and remount (React's development double mount, a crash screen retry). */
let visit: { gaps: Away[]; ending: ReturnType<typeof setTimeout> | null } | null = null;

const remember = () => { void settings.setMine(KEY, now()); };

export function useAway(): readonly Away[] {
  const [gaps, setGaps] = useState<readonly Away[]>(visit?.gaps ?? []);
  useEffect(() => {
    let alive = true;
    const started = now();
    if (visit?.ending) { clearTimeout(visit.ending); visit.ending = null; }
    const loaded = visit ? Promise.resolve() : db.load(SETTINGS_COLLECTION);
    void loaded.catch((error: unknown) => console.warn('[pet-holt] settings are not readable yet', error)).then(() => {
      if (!alive) return;
      visit ??= { gaps: [entryGap(settings.getMine(KEY, 0), started)], ending: null };
      setGaps(visit.gaps);
    });

    let hiddenAt = 0;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = now();
        remember();
      } else if (hiddenAt && visit) {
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
      if (current) current.ending = setTimeout(() => { if (visit === current) visit = null; remember(); }, 60);
    };
  }, []);
  return gaps;
}
