// One join of everything a Driftwood screen reads: keepsakes, what we know about them, sealed sides, the vault, the outbox.
import { createContext, use, useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { get, set } from 'idb-keyval';
import { rng, dailySeed } from '@/core/gamekit';
import { blobs, newId, useCollection, useSpace, type Doc } from '@/core/sdk';
import { useInbox, useMySetting } from '@/core/services';
import { useKeepsakes, useUs, type Keepsake } from '@/kits/us-common-kit';
import { useSealedPairs } from '@/kits/us-seal-kit';
import { pairIdOf } from './ids';
import { echoesFor, pickResurface, type Echo, type Pair } from './logic';
import { COLL, ID, PAIR_OPTIONS, type KeepsakeMeta, type Laugh, type SideBody, type VaultEntry } from './model';
import { Outbox, type OutboxItem } from './outbox';
import { releaseUrls } from './photos';
import { dayOf, isOffline, landPhotos, type Ctx } from './store';

// --------------------------------------------------------------------------------------------- the one outbox

let findKeepsake: (kid: string) => Keepsake | undefined = () => undefined;
const online = (): boolean => typeof navigator === 'undefined' || navigator.onLine;

const outboxes = new Map<string, Outbox>();
export function outboxFor(space: string, me: string): Outbox {
  const key = `${ID}.outbox.${space}.${me}`;
  let box = outboxes.get(key);
  if (!box) {
    outboxes.set(key, (box = new Outbox({
      read: async () => (await get<OutboxItem[]>(key)) ?? [],
      write: (items) => set(key, items),
      upload: (photo, opts) => blobs.upload(photo, opts),
      remove: (id) => blobs.remove(id),
      land: (target, photos, info) => landPhotos(target, photos, info, (kid) => findKeepsake(kid)),
      online, isOffline, newKey: newId, release: releaseUrls,
    })));
  }
  return box;
}

// ------------------------------------------------------------------------------------------ what floats back up

export interface Washed { echoes: Echo[]; laugh: Laugh | null }

const asLaugh = (d: Doc<VaultEntry>): Laugh => ({ ...d.data, id: d.id, pending: d.pending });

export function useVault(): { laughs: Laugh[]; loading: boolean } {
  const { docs, loading } = useCollection<VaultEntry>(COLL.vault);
  const laughs = useMemo(() => docs.filter((d) => d.data).map(asLaugh).sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : -1)), [docs]);
  return { laughs, loading };
}

/** The same on both phones whenever their dates agree (4.3, 4.7). */
export function useWashed(list: Keepsake[], laughs: Laugh[], today: string): Washed {
  return useMemo(() => {
    const echoes = echoesFor(list, today);
    return { echoes, laugh: pickResurface(laughs, today, echoes.length === 0, rng(dailySeed(`${ID}.laugh`)), dayOf) };
  }, [list, laughs, today]);
}

export function useSwitches(): { echoes: boolean; setEchoes(v: boolean): void; laughs: boolean; setLaughs(v: boolean): void } {
  const [echoes, setEchoes] = useMySetting(`${ID}.showEchoes`, true);
  const [laughs, setLaughs] = useMySetting(`${ID}.resurface`, true);
  return useMemo(() => ({ echoes, setEchoes: (v) => void setEchoes(v), laughs, setLaughs: (v) => void setLaughs(v) }), [echoes, setEchoes, laughs, setLaughs]);
}

// -------------------------------------------------------------------------------------------------- the context

export interface Driftwood {
  ctx: Ctx;
  outbox: Outbox;
  waiting: readonly OutboxItem[];
  /** the timeline: nothing tucked away */
  list: Keepsake[];
  tucked: Keepsake[];
  byId: ReadonlyMap<string, Keepsake>;
  metas: ReadonlyMap<string, KeepsakeMeta>;
  pairs: ReadonlyMap<string, Pair>;
  laughs: Laugh[];
  washed: Washed;
  switches: ReturnType<typeof useSwitches>;
  loading: boolean;
}

const Context = createContext<Driftwood | null>(null);

export function DriftwoodProvider({ children }: { children: ReactNode }): ReactNode {
  const { me, partner, today } = useUs();
  const space = useSpace().id;
  const all = useKeepsakes({ includeHidden: true });
  const { docs, loading } = useCollection<KeepsakeMeta>(COLL.meta);
  const sealed = useSealedPairs<SideBody>(COLL.sides, PAIR_OPTIONS);
  const { laughs } = useVault();
  const switches = useSwitches();
  const outbox = outboxFor(space, me.id);
  const waiting = useSyncExternalStore(outbox.subscribe, outbox.snapshot, outbox.snapshot);

  const list = useMemo(() => all.filter((k) => !k.hidden), [all]);
  const washed = useWashed(list, laughs, today);
  const byId = useMemo(() => new Map(all.map((k) => [k.id, k])), [all]);
  const metas = useMemo(() => new Map(docs.filter((d) => d.data).map((d) => [d.id, d.data])), [docs]);
  const pairs = useMemo(() => new Map(sealed.map((p) => [p.pairId, p.state])), [sealed]);
  useEffect(() => {
    findKeepsake = (kid) => byId.get(kid);
  }, [byId]);

  const value = useMemo<Driftwood>(() => ({
    ctx: { me, partner, today }, outbox, waiting, list, tucked: all.filter((k) => k.hidden), byId, metas, pairs, laughs, washed, switches, loading,
  }), [me, partner, today, outbox, waiting, list, all, byId, metas, pairs, laughs, washed, switches, loading]);
  return <Context value={value}>{children}</Context>;
}

export function useDriftwood(): Driftwood {
  const value = use(Context);
  if (!value) throw new Error('us-memories: useDriftwood() outside the feature');
  return value;
}

/** What a card or a screen needs to know about one keepsake beyond the keepsake. */
export function useAbout(kid: string): { meta: KeepsakeMeta | undefined; pair: Pair | undefined; item: OutboxItem | undefined } {
  const d = useDriftwood();
  return { meta: d.metas.get(kid), pair: d.pairs.get(pairIdOf(kid)), item: d.waiting.find((i) => i.target.kid === kid) };
}

/** Put away the notices of mine that this screen answers. Only my own inbox: the partner's stay theirs. */
export function useAnswered(match: (n: { key: string | null; link: string | null }) => boolean): void {
  const { items, dismiss } = useInbox();
  const mine = items.filter((n) => n.feature === ID && match(n)).map((n) => n.id).join(' ');
  useEffect(() => {
    if (!mine) return;
    for (const id of mine.split(' ')) dismiss(id).catch((e: unknown) => console.error('[us-memories] putting a notice away failed', e));
  }, [mine, dismiss]);
}
