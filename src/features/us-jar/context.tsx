// What every screen of the jar needs, read once at the root (spec 5.2).
import { createContext, use, useEffect, useRef, useState } from 'react';
import { usePresence, type Member } from '@/core/sdk';
import type { LocalDay, MemberId, ThanksView, UsContext } from '@/kits/us-common-kit';
import { isPourDay } from './jarDays';
import type { OpeningDoc } from './pour';

export const OPENINGS = 'us-jar.openings';
export const KEPT = 'us-jar.kept';
export interface KeptDoc {
  by: MemberId;
  at: number;
}

export interface JarState extends UsContext {
  all: ThanksView[];
  kept: ReadonlySet<string>;
  openings: ReadonlyMap<LocalDay, OpeningDoc>;
  /** False only for the moment it takes to read this phone's copy. */
  ready: boolean;
  /** The thanks have had time to arrive too: an unknown id really is unknown. */
  settled: boolean;
  /** The pour my partner is standing at, if any. */
  partnerPour: LocalDay | null;
  /** The note I have just dropped, so the jar can show it falling in. */
  dropped: string | null;
  setDropped(id: string | null): void;
}

export const JarContext = createContext<JarState | null>(null);
export function useJar(): JarState {
  const jar = use(JarContext);
  if (!jar) throw new Error('useJar() belongs inside the us-jar root');
  return jar;
}

export const nameOf = (jar: Pick<JarState, 'me' | 'partner'>, id: MemberId): string =>
  id === jar.me.id ? 'you' : (jar.partner?.name ?? 'your partner');
export const memberOf = (jar: Pick<JarState, 'me' | 'partner'>, id: MemberId): Member | null => (id === jar.me.id ? jar.me : jar.partner);

const LEAVE_MS = 3000;

/** The partner's pour day. Arriving shows at once; leaving waits three seconds, because connections flicker. */
export function usePartnerPour(today: LocalDay): LocalDay | null {
  const presence = usePresence();
  const raw = presence.online ? presence.state.usJarPour : null;
  const here = typeof raw === 'string' && isPourDay(raw, today) ? raw : null;
  const [held, setHeld] = useState<LocalDay | null>(here);
  useEffect(() => {
    if (here) {
      setHeld(here);
      return;
    }
    const timer = setTimeout(() => setHeld(null), LEAVE_MS);
    return () => clearTimeout(timer);
  }, [here]);
  return here ?? held;
}

/** `value`, but a change to `false` has to last `ms` before it shows. */
export function useSteady(value: boolean, ms: number): boolean {
  const [steady, setSteady] = useState(true);
  useEffect(() => {
    if (value) {
      setSteady(true);
      return;
    }
    const timer = setTimeout(() => setSteady(false), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return value || steady;
}

/** True once `ms` have gone by since the screen appeared. */
export function useAfter(ms: number): boolean {
  const [done, setDone] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setDone(true), ms);
    return () => clearTimeout(timer);
  }, [ms]);
  return done;
}

/** Runs once when a screen is really left, not on React's rehearsal unmount in development. */
export function useOnLeave(run: () => void): void {
  const latest = useRef(run);
  const here = useRef(false);
  useEffect(() => {
    latest.current = run;
  });
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
      setTimeout(() => {
        if (!here.current) latest.current();
      }, 0);
    };
  }, []);
}
