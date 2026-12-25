// Internal hooks shared by the screens: typed live documents, my private record, a device preference, a busy flag.
import { useCallback, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  COLL, JOURNEY_ID, PREFS,
  type AnswerView, type BasketDoc, type FirstAnswerDoc, type JourneyDoc, type MyDoc, type PlanksDoc, type WelcomeDraft,
} from './docs';
import type { BasketDocs } from './logic/basket';
import { meIn, partnerIn } from './logic/pairing';
import { answerView, basketDocs, mergeMine } from './ops/store';
import { useEnv, type RaftInfo, type RaftMember } from './ports';

export function useRaft(): RaftInfo | null | undefined {
  return useEnv().identity.useRaft();
}
export interface Crew { raft: RaftInfo; me: RaftMember; partner?: RaftMember }
export function useCrew(): Crew | null {
  const raft = useRaft();
  return useMemo(() => (raft ? { raft, me: meIn(raft), partner: partnerIn(raft) } : null), [raft]);
}

export function useJourneyDoc(): { journey: JourneyDoc | undefined; loading: boolean } {
  const { docs, loading } = useEnv().docs.use<JourneyDoc>(COLL.journey);
  return { journey: docs.find((d) => d.id === JOURNEY_ID)?.data, loading };
}
export function usePlanksDocs(raft: RaftInfo | null | undefined): { mine?: PlanksDoc; theirs?: PlanksDoc; loading: boolean } {
  const { docs, loading } = useEnv().docs.use<PlanksDoc>(COLL.planks);
  const partner = partnerIn(raft)?.id;
  return { mine: docs.find((d) => d.id === raft?.me)?.data, theirs: docs.find((d) => d.id === partner)?.data, loading };
}

const NO_RECORD: MyDoc = {};
/** My private record and a way to add to it. `loading` keeps one-time things from flashing before it is read. */
export function useMine(): { mine: MyDoc; loading: boolean; patch(p: MyDoc): Promise<void> } {
  const env = useEnv();
  const me = useRaft()?.me;
  const { docs, loading } = env.docs.use<MyDoc>(COLL.me);
  const patch = useCallback(async (p: MyDoc) => {
    if (me) await mergeMine(env, me, p);
  }, [env, me]);
  return { mine: docs.find((d) => d.id === me)?.data ?? NO_RECORD, loading: loading || !me, patch };
}

/** The six possible basket documents of whoever packed it. */
export function useBasketDocs(packer: string | undefined): { docs: BasketDocs; firstq: AnswerView[]; loading: boolean } {
  const env = useEnv();
  const basket = env.docs.use<BasketDoc>(COLL.basket);
  const firstq = env.docs.use<FirstAnswerDoc>(COLL.firstq);
  return useMemo(() => ({
    docs: packer ? basketDocs(basket.docs, firstq.docs, packer) : {},
    firstq: firstq.docs.flatMap((d) => { const view = answerView(d); return view && d.id === view.memberId ? [view] : []; }),
    loading: basket.loading || firstq.loading,
  }), [basket, firstq, packer]);
}

export function useEnvPref<T>(key: string, fallback: T): [T, (value: T) => void] {
  const { prefs } = useEnv();
  const read = () => prefs.get<T>(key, fallback);
  const value = useSyncExternalStore((fn) => prefs.subscribe(key, fn), read, read);
  const set = useCallback((next: T) => prefs.set(key, next), [prefs, key]);
  return [value, set];
}

/** The welcome draft: saved on every change, so a closed app loses nothing. */
export function useDraft(): { draft: WelcomeDraft; save(p: Partial<WelcomeDraft>): WelcomeDraft; clear(): void } {
  const env = useEnv();
  const [stored] = useEnvPref<WelcomeDraft | null>(PREFS.draft, null);
  const [fresh] = useState<WelcomeDraft>(() => ({ id: env.device.newId(), step: 'hello', touchedAt: env.device.now() }));
  const save = useCallback((p: Partial<WelcomeDraft>) => {
    const next = { ...(env.prefs.get<WelcomeDraft | null>(PREFS.draft, null) ?? fresh), ...p, touchedAt: env.device.now() };
    env.prefs.set(PREFS.draft, next);
    return next;
  }, [env, fresh]);
  const clear = useCallback(() => env.prefs.set(PREFS.draft, null), [env]);
  return { draft: stored ?? fresh, save, clear };
}

/** Runs one async job at a time and reports a failure instead of losing it. */
export function useBusy(): { busy: boolean; failed: boolean; run<T>(job: () => Promise<T>): Promise<T | undefined>; reset(): void } {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const running = useRef(false);
  const run = useCallback(async <T,>(job: () => Promise<T>): Promise<T | undefined> => {
    if (running.current) return undefined;
    running.current = true;
    setBusy(true);
    setFailed(false);
    try {
      return await job();
    } catch (error) {
      console.warn('[meta-onboarding]', error);
      setFailed(true);
      return undefined;
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);
  return { busy, failed, run, reset: useCallback(() => setFailed(false), []) };
}
