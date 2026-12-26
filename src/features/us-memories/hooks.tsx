// One join of everything a Driftwood screen reads: keepsakes, what we know about them, sealed sides, the vault, the outbox.
import { createContext, use, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { get, set } from 'idb-keyval';
import { blobs, newId, useCollection, useSpace } from '@/core/sdk';
import { day, useInbox } from '@/core/services';
import { useKeepsakes, useUs, type Keepsake } from '@/kits/us-common-kit';
import { useSealedPairs } from '@/kits/us-seal-kit';
import { pairIdOf } from './ids';
import { steady, type Pair } from './logic';
import { COLL, ID, PAIR_OPTIONS, type KeepsakeMeta, type Laugh, type SideBody } from './model';
import { Outbox, type OutboxItem } from './outbox';
import { releaseUrls } from './photos';
import { isOffline, landPhotos, photoLimit, type Ctx } from './store';
import { useSwitches, useVault, useWashed, type Washed } from './washed';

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
      online, isOffline, limitOf: photoLimit, today: () => day.today(), newKey: newId, release: releaseUrls,
    })));
  }
  return box;
}

// -------------------------------------------------------------------------------------------------- the context

export interface Driftwood {
  ctx: Ctx;
  outbox: Outbox;
  waiting: readonly OutboxItem[];
  /** today's uploads are used up; the rest go tomorrow */
  resting: boolean;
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
/** Only the people and the day. What cards read, so that a card is not drawn again for somebody else's news. */
const PeopleContext = createContext<Ctx | null>(null);

export function DriftwoodProvider({ children }: { children: ReactNode }): ReactNode {
  const { me, partner, today } = useUs();
  const space = useSpace().id;
  const all = useSteady(useKeepsakes({ includeHidden: true }));
  const { docs, loading } = useCollection<KeepsakeMeta>(COLL.meta);
  const sealed = useSealedPairs<SideBody>(COLL.sides, PAIR_OPTIONS);
  const { laughs } = useVault();
  const switches = useSwitches();
  const outbox = outboxFor(space, me.id);
  const waiting = useSyncExternalStore(outbox.subscribe, outbox.snapshot, outbox.snapshot);
  const resting = useSyncExternalStore(outbox.subscribe, outbox.resting, outbox.resting);

  const list = useMemo(() => all.filter((k) => !k.hidden), [all]);
  const washed = useWashed(list, laughs, today);
  const byId = useMemo(() => new Map(all.map((k) => [k.id, k])), [all]);
  const metas = useMemo(() => new Map(docs.filter((d) => d.data).map((d) => [d.id, d.data])), [docs]);
  const pairs = useMemo(() => new Map(sealed.map((p) => [p.pairId, p.state])), [sealed]);
  useEffect(() => {
    findKeepsake = (kid) => byId.get(kid);
  }, [byId]);

  const ctx = useMemo<Ctx>(() => ({ me, partner, today }), [me, partner, today]);
  const value = useMemo<Driftwood>(() => ({
    ctx, outbox, waiting, resting, list, tucked: all.filter((k) => k.hidden), byId, metas, pairs, laughs, washed, switches, loading,
  }), [ctx, outbox, waiting, resting, list, all, byId, metas, pairs, laughs, washed, switches, loading]);
  return <PeopleContext value={ctx}><Context value={value}>{children}</Context></PeopleContext>;
}

function useSteady(next: Keepsake[]): Keepsake[] {
  const [last, setLast] = useState({ from: next, list: next });
  if (last.from === next) return last.list;
  const list = steady(last.list, next);
  setLast({ from: next, list });
  return list;
}

export function useCtx(): Ctx {
  const value = use(PeopleContext);
  if (!value) throw new Error('us-memories: useCtx() outside the feature');
  return value;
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
