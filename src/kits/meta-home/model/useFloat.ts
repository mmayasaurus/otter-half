// The shared float docs, mine and my partner's (spec 4.17, 5.1), and small time hooks.
import { useEffect, useMemo, useRef, useState } from 'react';
import { COLL, HOME } from '../config';
import { msToNextBoundary, nextFloat, normalizeFloat } from '../logic';
import { port } from '../port';
import type { FloatDoc } from '../types';
import { report } from '../touch/sendTouch';
import { patchMe, readMe } from './useMe';

export function useFloats(): { mine: FloatDoc | null; theirs: FloatDoc | null; loading: boolean } {
  const p = port();
  const me = p.useMe()?.id;
  const partner = p.usePartner()?.id;
  const { docs, loading } = p.db.useDocs<FloatDoc>(COLL.float);
  return useMemo(() => {
    const of = (id: string | undefined): FloatDoc | null => (id ? normalizeFloat(id, docs.find((d) => d.id === id)?.data) : null);
    return { mine: of(me), theirs: of(partner), loading };
  }, [docs, loading, me, partner]);
}

function writeFloat(patch: Partial<Pick<FloatDoc, 'nap' | 'veil'>>): void {
  const p = port();
  const me = p.me();
  if (!me) return;
  p.db.merge(COLL.float, me.id, { memberId: me.id, ...patch, updatedAt: p.now() }).catch(report('float doc'));
}

/** An explicit "that's me for today" with nap sharing on. */
export function napUntil(until: number): void {
  patchMe({ napUntil: until });
  writeFloat({ nap: { on: true, until } });
}

/** Keeps my float doc true to my quiet tide, presence level and nap choice; writes only on a change. */
export function useHonestFloat(presenceShared: boolean | null): void {
  const p = port();
  const quietUntil = p.useQuietTide().until;
  const me = p.useMe()?.id;
  const { docs } = p.db.useDocs<{ napShare?: boolean }>(COLL.me);
  const napShare = docs.find((d) => d.id === me)?.data.napShare ?? null;
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (!me) return undefined;
    let alive = true;
    const check = (): void => {
      if (!alive) return;
      const now = p.now();
      const prev = normalizeFloat(me, p.db.get<FloatDoc>(COLL.float, me));
      const next = nextFloat(prev, { nowMs: now, quietUntil, lastQuietUntil: last.current, presenceShared, napShare: readMe().napShare, chosenNapUntil: readMe().napUntil });
      if (quietUntil !== null && quietUntil > now) last.current = quietUntil;
      else if (next) last.current = null;
      if (next) writeFloat(next);
    };
    // both documents first, or an empty cache would look like "nothing set"
    Promise.all([p.db.load(COLL.float), p.db.load(COLL.me)]).then(check, check);
    const timer = setInterval(check, 60_000);
    const onVisible = (): void => {
      if (document.visibilityState === 'visible') check();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [p, me, quietUntil, presenceShared, napShare]);
}

/** Server time, refreshed every half minute and on return to the app: enough for a nap or quiet tide to end. */
export function useNow(everyMs = 30_000): number {
  const p = port();
  const [value, setValue] = useState(() => p.now());
  useEffect(() => {
    const tick = (): void => setValue(p.now());
    const timer = setInterval(tick, everyMs);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [p, everyMs]);
  return value;
}

/** The device clock, re-read at 05:00, 08:00, 17:00 and 20:00 and on return to the app. */
export function useDeviceHour(): { hour: number; month: number } {
  const read = (): { hour: number; month: number } => {
    const d = new Date(port().now());
    return { hour: d.getHours(), month: d.getMonth() };
  };
  const [state, setState] = useState(read);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const arm = (): void => {
      clearTimeout(timer);
      setState((prev) => {
        const next = read();
        return prev.hour === next.hour && prev.month === next.month ? prev : next;
      });
      timer = setTimeout(arm, msToNextBoundary(new Date(port().now())) + 250);
    };
    arm();
    document.addEventListener('visibilitychange', arm);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', arm);
    };
  }, []);
  return state;
}

/** True once `on` has held for `ms`; false at once when it drops. */
export function useHeld(on: boolean, ms: number): boolean {
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!on) {
      setHeld(false);
      return undefined;
    }
    const timer = setTimeout(() => setHeld(true), ms);
    return () => clearTimeout(timer);
  }, [on, ms]);
  return on && held;
}

/** Partner in the app and not veiled, held for two seconds (spec 4.3). */
export function useGlow(theirs: FloatDoc | null): boolean {
  const p = port();
  const hasPartner = p.usePartner() !== null;
  const { online } = p.usePresence();
  const connected = p.useConnection().online;
  return useHeld(hasPartner && online && connected && theirs?.veil !== true, HOME.PRESENCE_ON_MS);
}
