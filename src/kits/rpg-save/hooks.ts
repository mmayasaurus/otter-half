// React bindings. No rules live here: every hook reads the selectors and says when to read again.
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { Id, ItemInstance, MemberId, Slot, StandingOrders, YarnEntry } from '@/kits/rpg-engine';
import type { CollectionKey } from './constants';
import { theKit } from './instance';
import type { Kit } from './kit';
import { DEPS } from './selectors';
import type {
  AssistsView, CampaignView, CodexKind, CodexView, Counter, ExpeditionDoc, GrantReceipt, PartyView, PlaqueDoc, QuestDoc,
  ReachableView, ReceiptDoc, ReceiptRow, RpgSettingsView, RunDoc, SealedPair, SealOpts, StationId, StationView, StepsView, TimerDoc,
  TogetherGateView, WaitingOnMe,
} from './types';

type ReadWith = 'here' | 'content' | 'seals';

/** Reads again whenever one of `keys` (or presence, content, a waiting draft) changes; the result is kept otherwise. */
export function useLive<T>(keys: readonly CollectionKey[], read: (kit: Kit) => T, deps: readonly unknown[], also: readonly ReadWith[] = []): T {
  const kit = theKit();
  const { store, here, env, seals } = kit;
  const alsoKey = also.join();
  const subscribe = useCallback((cb: () => void) => {
    const offs = [store.subscribe(keys, cb), env.onCrew(cb)];
    if (alsoKey.includes('here')) offs.push(here.subscribe(cb));
    if (alsoKey.includes('content')) offs.push(env.content.subscribe(cb));
    if (alsoKey.includes('seals')) offs.push(seals.subscribe(cb));
    return () => { for (const off of offs) off(); };
  }, [store, here, env, seals, keys, alsoKey]);
  const stamp = useSyncExternalStore(subscribe, () => {
    const { me, partner } = env.crew();
    return `${store.versionOf(keys)}/${here.version()}/${seals.version()}/${env.content.get() ? 1 : 0}/${me?.id}/${partner?.id}`;
  });
  useEffect(() => { store.loadAll().catch(() => undefined); }, [store]);
  // `read` is a new function every render; what it closes over is listed in `deps`
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => read(kit), [kit, stamp, ...deps]);
}

/** Renders again at a moment in time, for answers that change by the clock alone. Returns a number to depend on. */
function useWake(at: number | undefined): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (at === undefined) return;
    const { env } = theKit();
    return env.after(Math.max(1, at - env.now() + 5), () => setN((was) => was + 1));
  }, [at]);
  return n;
}

const usePort = (): Kit['env']['port'] => theKit().env.port;

export const useCampaign = (): CampaignView => useLive(DEPS.campaign, (k) => k.read.campaignView(), []);

export function useRpgSettings(): RpgSettingsView {
  const port = usePort();
  const knottier = port.useMutual('custom.rpg.knottier');
  const open = port.useMutual('custom.rpg.open-table');
  return useLive(DEPS.settings, (k) => k.read.settings(), [knottier, open]);
}

export function useParty(): PartyView {
  const port = usePort();
  const ashore = port.usePartnerAshore();
  const knottier = port.useMutual('custom.rpg.knottier');
  return useLive(DEPS.party, (k) => k.read.party(), [ashore, knottier], ['here', 'content']);
}

export const useItems = (f: { ownerId?: MemberId; slot?: Slot } = {}): ItemInstance[] =>
  useLive(DEPS.items, (k) => k.read.items(f), [f.ownerId, f.slot], ['content']);
export const useEquipped = (memberId: MemberId): Partial<Record<Slot, ItemInstance>> =>
  useLive(DEPS.equipped, (k) => k.read.equipped(memberId), [memberId]);
export const useMaterials = (memberId?: MemberId): Record<Id, number> =>
  useLive(DEPS.materials, (k) => k.read.materials(memberId), [memberId]);
export const useOrders = (memberId?: MemberId): StandingOrders | undefined =>
  useLive(DEPS.orders, (k) => k.read.orders(memberId), [memberId]);

export function useSteps(): StepsView {
  const today = usePort().useToday();
  return useLive(DEPS.steps, (k) => k.read.steps(), [today], ['here']);
}

export const useExpedition = (id?: string): ExpeditionDoc | undefined =>
  useLive(DEPS.expedition, (k) => k.read.expedition(id), [id]);

export function useReachable(expeditionId?: string): ReachableView {
  const ashore = usePort().usePartnerAshore();
  const [until, setUntil] = useState<number>();
  const woke = useWake(until);
  const view = useLive(DEPS.reachable, (k) => k.read.reachable(expeditionId), [expeditionId, ashore, woke], ['here']);
  if (view.resolvesAt !== until) setUntil(view.resolvesAt);
  return view;
}

/** A run. Mounted on that run's own screen, it also tells the partner's phone which one is open here. */
export function useRun(runId: string): RunDoc | undefined {
  const run = useLive(DEPS.run, (k) => k.read.run(runId), [runId]);
  const path = run?.status === 'open' ? theKit().rpgLinks.run(run) : null;
  useEffect(() => {
    if (!path || !window.location.pathname.startsWith(path)) return;
    return theKit().enterRun(runId);
  }, [path, runId]);
  return run;
}

/** Every run that is still open, the newest first: path stops, side runs and far trips alike. */
export const useOpenRuns = (): RunDoc[] => useLive(DEPS.run, (k) => k.read.openRuns(), []);
/** Open runs where my partner has locked their half and mine is missing. One entry per run. */
export const useWaitingOnMe = (): WaitingOnMe[] => useLive(DEPS.waitingOnMe, (k) => k.read.waitingOnMe(), []);

export function useTogetherGate(runId: string): TogetherGateView {
  const ashore = usePort().usePartnerAshore();
  const [until, setUntil] = useState<number>();
  const woke = useWake(until);
  const view = useLive(DEPS.gate, (k) => k.read.gate(runId), [runId, ashore, woke], ['here']);
  if (view.until !== until) setUntil(view.until);
  return view;
}

export const useStations = (): Record<StationId, StationView> => useLive(DEPS.stations, (k) => k.read.stations(), []);
export const usePlaques = (stationId?: StationId): PlaqueDoc[] => useLive(DEPS.plaques, (k) => k.read.plaques(stationId), [stationId]);
export const useTimers = (kind?: Id): TimerDoc[] => useLive(DEPS.timers, (k) => k.read.timers(kind), [kind]);
export const useFlags = (chapterId: Id): Record<string, number> => useLive(DEPS.flags, (k) => k.read.flags(chapterId), [chapterId]);
export const useQuest = (questId: Id): QuestDoc | undefined => useLive(DEPS.quests, (k) => k.read.quest(questId), [questId]);
export const useQuests = (): QuestDoc[] => useLive(DEPS.quests, (k) => k.read.quests(), []);
export const useYarn = (o: { chapterId?: Id; limit?: number; since?: number } = {}): YarnEntry[] =>
  useLive(DEPS.yarn, (k) => k.read.yarn(o), [o.chapterId, o.limit, o.since]);
export const useCodex = (kind: CodexKind): Record<Id, CodexView> => useLive(DEPS.codex, (k) => k.read.codex(kind), [kind]);
export const useCounters = (): Record<Counter, number> => useLive(DEPS.codex, (k) => k.read.counters(), []);
export const useAssists = (memberId?: MemberId): AssistsView => useLive(DEPS.assists, (k) => k.read.assists(memberId), [memberId]);
export const useReceipt = (key: string): GrantReceipt | undefined => useLive(DEPS.receipts, (k) => k.read.receipt(key), [key]);
export function useReceipts(f: { kinds: ReceiptDoc['kind'][]; since?: number; by?: MemberId }): ReceiptRow[] {
  const kinds = f.kinds.join();
  return useLive(DEPS.receipts, (k) => k.read.receipts(f), [kinds, f.since, f.by]);
}

/** Saves a half-made answer when the screen closes or the page is about to go. */
export function useFlushDrafts(contextId: string): void {
  useEffect(() => {
    const { seals } = theKit();
    // a phone may drop a page in the background without a word, so going out of sight counts as leaving
    const hidden = (): void => { if (document.visibilityState === 'hidden') seals.keepDrafts(); };
    window.addEventListener('pagehide', seals.keepDrafts);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      window.removeEventListener('pagehide', seals.keepDrafts);
      document.removeEventListener('visibilitychange', hidden);
      void seals.flushDrafts(contextId);
    };
  }, [contextId]);
}

const SEALS: readonly CollectionKey[] = ['seals', 'heroes', 'campaign'];

export function useSealedPair<T>(contextId: string, o: SealOpts = {}): SealedPair<T> {
  const { open, strict, epoch, runId } = o;
  const view = useLive(SEALS, (k) => k.seals.view<T>(contextId, { open, strict, epoch, runId }), [contextId, open, strict, epoch, runId], ['seals']);
  useFlushDrafts(contextId);
  return useMemo(() => {
    const opts: SealOpts = {
      ...(open !== undefined ? { open } : {}), ...(strict !== undefined ? { strict } : {}), ...(epoch !== undefined ? { epoch } : {}),
      ...(runId !== undefined ? { runId } : {}),
    };
    return {
      ...view,
      draft: (p: T) => theKit().seals.draft(contextId, opts, p),
      lock: (p: T) => theKit().seals.lock(contextId, opts, p),
      unlock: () => theKit().seals.unlock(contextId, opts),
    };
  }, [view, contextId, open, strict, epoch, runId]);
}
