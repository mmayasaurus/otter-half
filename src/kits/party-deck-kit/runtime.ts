// Where the hooks get the platform from. Tests and the demo page hand in a stand-in through RuntimeContext;
// everything else runs on the signed-in session. Not public.
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { link, useNav } from '@/core/nav';
import { newId, now, useConnection, useSession, type Member } from '@/core/sdk';
import { activity, rewards, useWallet } from '@/core/services';
import { TONIGHT_TTL_MS } from './constants';
import { moduleOf } from './defineDeck';
import { DeckEngine, type EngineInputs } from './engine';
import { isTonightSet, type TonightDoc } from './logic/tonight';
import { useConsent, type Consent } from './store/consent';
import { platformDb, type Db, type DbDoc } from './store/db';
import { keepReconciled } from './store/fenceStore';
import { RAFT, TONIGHT_ID } from './store/keys';
import type { Deck } from './types';

export interface Runtime {
  db: Db;
  now(): number;
  newId(): string;
  online: boolean;
  space: { id: string; createdAt: number } | null;
  me: Member | null;
  partner: Member | null;
  bondLevel: number;
  consent: Consent;
  tideDone(def: { id: string; title: string }, cycle: number): void;
  openComfort(): void;
}

export const RuntimeContext = createContext<Runtime | null>(null);

/** The only rewards call and the only feed post of the kit (spec section 7). */
export function celebrateTide(def: { id: string; title: string }, cycle: number): void {
  const feature = moduleOf(def.id);
  const key = `party-deck-kit:done:${def.id}:${cycle}`;
  void rewards.grant({ feature, reason: `Finished the ${def.title} deck`, xp: 10, key });
  void activity.post({ feature, text: `finished the ${def.title} deck`, icon: '🌊', together: true, link: link(feature, '/'), key });
}

export function useRuntime(): Runtime {
  const given = useContext(RuntimeContext);
  const { space, me, partner } = useSession();
  const { level } = useWallet();
  const consent = useConsent();
  const online = useConnection().online;
  const nav = useNav();
  const platform = useMemo((): Runtime => ({
    db: platformDb, now, newId, online, space, me, partner, bondLevel: level, consent, tideDone: celebrateTide,
    openComfort: () => nav.open('party-sandbar', '/comfort'),
  }), [online, space, me, partner, level, consent, nav]);
  return given ?? platform;
}

// ---- documents -----------------------------------------------------------------------------------------------------

/** The live list of a collection; loads it on mount. */
export function useDocs<T>(db: Db, coll: string): DbDoc<T>[] {
  useEffect(() => { void db.load(coll).catch(() => {}); }, [db, coll]); // offline: the cache is what there is
  return useSyncExternalStore((cb) => db.subscribe(coll, cb), () => db.list<T>(coll));
}

/** Re-renders the caller when Tonight lapses, which happens without any write. */
export function useTonightLapse(db: Db, now: () => number): number {
  const [tick, setTick] = useState(0);
  const doc = useDocs<TonightDoc>(db, RAFT).find((d) => d.id === TONIGHT_ID)?.data;
  useEffect(() => {
    if (!doc?.setAt || !isTonightSet(doc, now())) return;
    const timer = setTimeout(() => setTick((t) => t + 1), doc.setAt + TONIGHT_TTL_MS - now() + 50);
    return () => clearTimeout(timer);
  }, [doc, now, tick]);
  return tick;
}

/** Keeps my fence mark right for as long as anything of the kit is on screen and the Raft can be reached. */
export function useReconciler({ db, space, me, online }: Runtime): void {
  const live = useRef(online);
  useLayoutEffect(() => { live.current = online; }, [online]);
  const spaceId = space?.id;
  const meId = me?.id;
  useEffect(() => {
    if (!spaceId || !meId || !online) return;
    return keepReconciled(db, { spaceId, me: meId }, () => live.current);
  }, [db, spaceId, meId, online]);
}

// ---- engines ---------------------------------------------------------------------------------------------------------

interface Seat { engine: DeckEngine<unknown>; inputs: EngineInputs; ready: Promise<void>; markReady: () => void }
const seats = new WeakMap<Db, Map<string, Seat>>();

function seatFor<P>(rt: Runtime, deck: Deck<P>): Seat | null {
  const { db, space, me } = rt;
  if (!space || !me) return null;
  let byKey = seats.get(db);
  if (!byKey) seats.set(db, (byKey = new Map()));
  const key = `${space.id}|${me.id}|${deck.def.id}`;
  const known = byKey.get(key);
  if (known && known.engine.def === (deck.def as unknown)) return known;
  let markReady = () => {};
  const seat: Seat = {
    inputs: { heatCap: 1, bondLevel: 1, memberIds: [me.id] },
    ready: new Promise<void>((resolve) => { markReady = resolve; }),
    markReady: () => markReady(),
    engine: undefined as never,
  };
  seat.engine = new DeckEngine<P>({
    db, now: () => rt.now(), me: me.id, space: { id: space.id, createdAt: space.createdAt },
    inputs: () => seat.inputs, inputsReady: () => seat.ready, tideDone: (def, cycle) => rt.tideDone(def, cycle),
  }, deck) as unknown as DeckEngine<unknown>;
  byKey.set(key, seat);
  return seat;
}

export interface LiveEngine<P> {
  engine: DeckEngine<P> | null;
  inputs: EngineInputs;
  /** False while the switches are still being read from this phone's cache. */
  inputsReady: boolean;
  /** Changes whenever anything the engine reads has changed. */
  version: number;
}

const nothing = () => () => {};

/** The engine of a deck for the signed-in member, kept up to date and re-rendering the caller on change. */
export function useEngine<P>(rt: Runtime, deck: Deck<P>): LiveEngine<P> {
  const { db, space, me, partner, bondLevel } = rt;
  const { heatCap, loading } = rt.consent;
  // The runtime object changes with every setting; the seat only depends on who is asking and for which deck.
  const seat = seatFor(rt, deck);
  const engine = (seat?.engine ?? null) as DeckEngine<P> | null;
  const meId = me?.id;
  const partnerId = partner?.id;
  const inputs = useMemo((): EngineInputs => ({
    heatCap, bondLevel, memberIds: [meId, partnerId].filter((id): id is string => id !== undefined),
  }), [heatCap, bondLevel, meId, partnerId]);

  useLayoutEffect(() => {
    if (!seat) return;
    seat.inputs = inputs;
    if (!loading) seat.markReady();
  }, [seat, inputs, loading]);

  const subscribe = useMemo(() => (engine ? (cb: () => void) => engine.subscribe(cb) : nothing), [engine]);
  const stamp = useSyncExternalStore(subscribe, () => engine?.version() ?? 0);
  const lapse = useTonightLapse(db, rt.now);
  useReconciler(rt);
  useEffect(() => { void engine?.loadDocs(); }, [engine]);

  const ready = space !== null && !loading;
  return useMemo(() => ({ engine, inputs, inputsReady: ready, version: stamp * 1000 + lapse }), [engine, inputs, ready, stamp, lapse]);
}
