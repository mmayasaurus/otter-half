// Device-local memory, the outbox, and the one way every tool ends. Nothing here writes a synced document: the
// only shared effect of this module is the Cove engine's care log.
import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { link, go, useNav } from '@/core/nav';
import { getPref, setPref, usePref } from '@/core/prefs';
import { newId, now, usePartner } from '@/core/sdk';
import { day } from '@/core/services';
import { toast } from '@/core/ui';
import { takeLeftover, useSession as useCalmSession } from '@/kits/pet-calm-kit';
import type { SessionHandle, SessionSummary, UseSessionOpts } from '@/kits/pet-calm-kit';
import { useShareDefault } from '@/kits/pet-cove-kit';
import type { CareResult } from '@/kits/pet-cove-kit';
import { isHopeless, logSession, useItemShare } from './bridge';
import { COPY } from './content/lines';
import { SELF } from './logic/links';
import { careFor, runOfLeftover } from './logic/care';
import { cleanRecents, entryOfRun, pushRecent } from './logic/menu';
import { cleanOutbox, pruneOutbox, pushOutbox, restoreOutbox, takeOutbox } from './logic/outbox';
import { carry, withQuery } from './logic/params';
import type { CpMeta, OutboxRecord, Query, Recent, RunCtx, RunEnd, SweepPrefs, UiPrefs, UnknotPrefs, Variant } from './types';

// ---- preferences -------------------------------------------------------------------------------------------

const KEY = {
  recents: 'pet-calm.recents',
  sweep: 'pet-calm.sweep',
  unknot: 'pet-calm.unknot',
  ui: 'pet-calm.ui',
  outbox: 'pet-calm.outbox',
  meta: (resumeKey: string) => `pet-calm.cpmeta.${resumeKey}`,
} as const;

const NONE: never[] = [];
const SWEEP: SweepPrefs = { lanes: [null, null, null, null, null], intro: false };
const UNKNOT: UnknotPrefs = { stops: 4, style: 'squeeze', auto: true };
const UI: UiPrefs = { leePinned: false };

const readRecents = (): Recent[] => cleanRecents(getPref<unknown>(KEY.recents, NONE));
const readOutbox = (): OutboxRecord[] => cleanOutbox(getPref<unknown>(KEY.outbox, NONE));

export function useRecents(): Recent[] {
  const [raw] = usePref<unknown>(KEY.recents, NONE);
  return useMemo(() => cleanRecents(raw), [raw]);
}
export const clearRecents = (): void => setPref(KEY.recents, []);

function usePatchedPref<T extends object>(key: string, defaults: T): [T, (patch: Partial<T>) => void] {
  const [raw] = usePref<Partial<T> | null>(key, null);
  const value = useMemo(() => ({ ...defaults, ...raw }), [defaults, raw]);
  const patch = useCallback((next: Partial<T>) => setPref(key, { ...defaults, ...getPref<Partial<T> | null>(key, null), ...next }), [key, defaults]);
  return [value, patch];
}
export const useSweepPrefs = () => usePatchedPref(KEY.sweep, SWEEP);
export const useUnknotPrefs = () => usePatchedPref(KEY.unknot, UNKNOT);
export const useUiPrefs = () => usePatchedPref(KEY.ui, UI);
export const useOutboxCount = (): number => {
  const [raw] = usePref<unknown>(KEY.outbox, NONE);
  return useMemo(() => cleanOutbox(raw).length, [raw]);
};

// ---- what came of it: the results behind CareToast, in memory only -------------------------------------------

const results = new Map<string, CareResult>();
const takenBack = new Set<string>();
let shown: CareResult | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((fn) => fn());
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

export function useCareResult(entryId: string | undefined): CareResult | undefined {
  return useSyncExternalStore(subscribe, () => (entryId ? results.get(entryId) : undefined));
}
export const useTakenBack = (entryId: string | undefined): boolean =>
  useSyncExternalStore(subscribe, () => entryId !== undefined && takenBack.has(entryId));
/** The result whose toast is up. */
export const useShownResult = (): CareResult | null => useSyncExternalStore(subscribe, () => shown);
export function hideToast(result: CareResult): void {
  if (shown !== result) return;
  shown = null;
  emit();
}
/** The entry was taken back: nothing about it is offered any more. */
export function forgetResult(entryId: string): void {
  results.delete(entryId);
  takenBack.add(entryId);
  if (shown?.entry.id === entryId) shown = null;
  emit();
}
function publish(result: CareResult): void {
  shown = result;
  emit();
}

// ---- logging -------------------------------------------------------------------------------------------------

function store(result: CareResult): CareResult {
  results.set(result.entry.id, result);
  emit();
  return result;
}

/** Logs a run that counts and remembers it as recently used. `null` = it does not count; nothing happens. */
function logRun(end: RunEnd, ctx: RunCtx, variant: Variant): Promise<CareResult | null> | null {
  const input = careFor(end, ctx);
  if (!input) return null;
  const entry = entryOfRun(end);
  if (entry) setPref(KEY.recents, pushRecent(readRecents(), { entry, variant, at: now() }));
  const plain = careFor(end, { ...ctx, item: undefined, itemShare: undefined }) ?? input;
  return logSession(input, plain).then(store, (error: unknown) => {
    if (isHopeless(error)) console.error('[pet-calm] the care log refused a session', error);
    else setPref(KEY.outbox, pushOutbox(readOutbox(), { tryId: newId(), input, plain, at: now(), day: day.today() }));
    return null;
  });
}

let draining = false;
/** Sends what is waiting, oldest first, one at a time. Each record leaves the list before it is sent. */
export async function drainOutbox(): Promise<void> {
  if (draining) return;
  draining = true;
  try {
    for (;;) {
      const waiting = readOutbox();
      const { record, rest } = takeOutbox(pruneOutbox(waiting, now()));
      if (!record) {
        if (waiting.length > 0) setPref(KEY.outbox, []);
        return;
      }
      setPref(KEY.outbox, rest);
      try {
        publish(store(await logSession(record.input, record.plain)));
      } catch (error) {
        if (isHopeless(error)) {
          console.error('[pet-calm] the care log refused a waiting session', error);
          continue;
        }
        setPref(KEY.outbox, restoreOutbox(readOutbox(), record));
        return;
      }
    }
  } finally {
    draining = false;
  }
}

// ---- leftovers: sessions of a page that was closed or reloaded -------------------------------------------------

export const RESUME = { breath: 'pet-calm.breath', sweep: 'pet-calm.sweep', unknot: 'pet-calm.unknot', sound: 'pet-calm.sound' } as const;
export type ResumeKey = (typeof RESUME)[keyof typeof RESUME];
/** `pause` has no screen yet; an old note under its key is still cleared away. */
const LEFTOVER_KEYS: string[] = [...Object.values(RESUME), 'pet-calm.pause'];

let leftovers: { meta: CpMeta; summary: SessionSummary }[] | null = null;
/**
 * Collected once per page load, before any screen can start a session under the same key. A session of this
 * very page always reports itself, so there is never a leftover later on.
 */
export function collectLeftovers(): void {
  if (leftovers) return;
  leftovers = LEFTOVER_KEYS.flatMap((key) => {
    const summary = takeLeftover(key);
    const meta = getPref<CpMeta | null>(KEY.meta(key), null);
    if (meta) setPref(KEY.meta(key), null);
    return summary && meta ? [{ meta, summary }] : [];
  });
}
/** Logs what `collectLeftovers` found. The names for a *Full* label come from the caller. */
export function recoverLeftovers(ctx: Pick<RunCtx, 'paired' | 'shareDefault'>, namesOf: (meta: CpMeta, summary: SessionSummary) => RunEnd['extra']): void {
  const found = leftovers ?? [];
  leftovers = [];
  let kept = false;
  for (const { meta, summary } of found) {
    const run = logRun(runOfLeftover(meta, summary, namesOf(meta, summary)), { ...ctx, lee: meta.lee, item: meta.item, duo: meta.duo }, meta.variant ?? {});
    if (!run) continue;
    kept = true;
    void run.then((result) => result && publish(result));
  }
  if (kept) toast(COPY.recovered, { tone: 'cove', icon: '🌊' });
}

// ---- finishing a tool -------------------------------------------------------------------------------------------

/** The Done screen of a run. `early` marks one that did not count, so a reload still knows. */
export function donePath(end: Pick<RunEnd, 'tool' | 'ref'>, variant: Variant, kept: Query, more: { e?: string; early?: boolean }): string {
  return withQuery('/done', {
    tool: end.tool, ref: end.ref, e: more.e, early: more.early ? '1' : undefined,
    seconds: variant.seconds, stops: variant.stops, ...kept,
  });
}

export interface FinishOpts {
  variant: Variant;
  /** Leave the end frame up this long before moving on. */
  holdMs?: number;
  /** Log only: the screen stays, or is on its way out by itself. */
  stay?: boolean;
}
export interface Runner {
  /** A session has really started: leave the note that lets a killed page be recovered. */
  begin(key: ResumeKey, note: Pick<CpMeta, 'tool' | 'ref' | 'variant'>): void;
  /** Logs once per `begin`, moves to Done while this screen is still up. True when the session counted. */
  finish(end: RunEnd, opts: FinishOpts): boolean;
}

let latestRun: object | null = null;

/** The screen that is up now, kept by App.tsx; null once the module is left. */
let screen: string | null = null;
export const noteScreen = (path: string | null): void => {
  screen = path;
};

export function useRunner(query: Query): Runner {
  const nav = useNav();
  const partner = usePartner();
  const [shareDefault] = useShareDefault('calm');
  const kept = carry(query);
  const itemShare = useItemShare(kept.item);
  const latest = useRef({ nav, kept, ctx: null as unknown as RunCtx });
  latest.current = { nav, kept, ctx: { item: kept.item, itemShare, lee: kept.lee === '1', shareDefault, duo: false, paired: partner !== null } };

  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const noteKey = useRef<ResumeKey | null>(null);
  const closed = useRef(false);

  return useMemo<Runner>(
    () => ({
      begin(key, note) {
        closed.current = false;
        noteKey.current = key;
        const { ctx } = latest.current;
        setPref<CpMeta>(KEY.meta(key), { ...note, lee: ctx.lee, duo: ctx.duo, ...(ctx.item ? { item: ctx.item } : {}) });
      },
      finish(end, { variant, holdMs = 0, stay }) {
        if (closed.current) return false;
        closed.current = true;
        if (noteKey.current) setPref(KEY.meta(noteKey.current), null);
        const from = latest.current;
        const run = logRun(end, from.ctx, variant);
        const moves = stay !== true && mounted.current;
        const token = {};
        latestRun = token;
        let entryId: string | undefined;
        const path = () => donePath(end, variant, from.kept, { e: entryId, early: run === null });
        const move = () => {
          if (moves && mounted.current) from.nav.go(path(), { replace: true });
        };
        const moved = holdMs > 0 && moves ? new Promise<void>((resolve) => setTimeout(resolve, holdMs)).then(move) : Promise.resolve(move());
        void run?.then(async (result) => {
          entryId = result?.entry.id;
          await moved;
          if (!result) return;
          publish(result);
          // The entry arrived after the screen did: put its id in the address, so nothing is asked twice.
          if (latestRun === token && moves && screen === '/done') go(link(SELF, path()), { replace: true });
        });
        return run !== null;
      },
    }),
    [],
  );
}

/** The calm kit's open-ended timer, waiting while the page is hidden and going on when it is back. */
export function useRunClock(opts: Omit<UseSessionOpts, 'plannedSec' | 'whenHidden'>): SessionHandle {
  const session = useCalmSession({ plannedSec: 0, whenHidden: 'pause', ...opts });
  const { autoPaused, resume } = session;
  useEffect(() => {
    if (!autoPaused) return;
    const back = () => {
      if (document.visibilityState === 'visible') resume();
    };
    back();
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, [autoPaused, resume]);
  return session;
}

// ---- one visit --------------------------------------------------------------------------------------------------

/** Lullaby Count offers one more round, once per visit; the kit asks for a cap on it. */
let lullabyAgain = false;
export const lullabyRepeated = (): boolean => lullabyAgain;
export const noteLullabyRepeat = (): void => {
  lullabyAgain = true;
};
export const startVisit = (): void => {
  lullabyAgain = false;
};
