// Time, size and the otters: what every drawing of the den needs.
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { now } from '@/core/sdk';
import { day } from '@/core/services';
import { useWhereabouts } from '@/kits/pet-cove-kit';
import { CAPTIONS } from '../content/lines';
import { pickBy } from '../logic/hash';
import { bucketOf, otterSpots, timeOfDay, type OtterSpot, type TimeOfDay } from '../logic/otters';
import { useDen } from '../store/den';
import type { MemberId } from '../types';

/** The time, refreshed twice a minute while the page is visible. */
export function useSlowNow(): number {
  const [time, setTime] = useState(now);
  useEffect(() => {
    const tick = () => { if (document.visibilityState === 'visible') setTime(now()); };
    const timer = setInterval(tick, 30_000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick); };
  }, []);
  return time;
}

export interface Scene {
  time: number;
  tod: TimeOfDay;
  otters: OtterSpot[];
  caption: string;
  /** what a plaque says about somebody who is out, or null */
  outLine(id: MemberId): string | null;
}

export function useScene(): Scene {
  const { state, me, partner, spaceId } = useDen();
  const time = useSlowNow();
  const mine = useWhereabouts(me.id);
  const theirs = useWhereabouts(partner?.id ?? '');
  const bucket = bucketOf(time);
  const tod = timeOfDay(new Date(time).getHours());
  const partnerId = partner?.id;
  const otters = useMemo(() => otterSpots({
    now: bucket * 600_000, spaceId, state,
    where: { [me.id]: mine?.state, ...(partnerId ? { [partnerId]: theirs?.state } : {}) },
  }), [bucket, spaceId, state, me.id, partnerId, mine?.state, theirs?.state]);
  return {
    time, tod, otters, caption: pickBy(CAPTIONS[tod], `${day.today()}|${tod}`),
    outLine(id) {
      const w = id === me.id ? mine : theirs;
      return w?.state === 'voyage' ? w.label || '' : null;
    },
  };
}

/** The size of an element's content box, kept up to date. */
export function useSize<T extends HTMLElement>(): [RefObject<T | null>, { width: number; height: number }] {
  const ref = useRef<T | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setSize((s) => (s.width === el.clientWidth && s.height === el.clientHeight ? s : { width: el.clientWidth, height: el.clientHeight }));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, size];
}
