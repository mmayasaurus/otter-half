// The garden as data: kit items, stalk checkpoints and the live fold over the care log, plus the quiet work of
// keeping the checkpoints up to date (spec 4.4). Mounted once by App; every screen reads it through context.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ConflictError, OfflineError, db, now, useCollection, useConnection, useMe, usePartner } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { day, useToday } from '@/core/services';
import { settle, useCareItems, useCareRange } from '@/kits/pet-cove-kit';
import type { CareEntry, CareItem, LocalDay, MemberId } from '@/kits/pet-cove-kit';
import { useMyOtter, usePartnerOtter } from '@/kits/pet-otter-kit';
import { bedOf, byBed } from './bed';
import type { Bed } from './bed';
import { ID, ORPHAN_MS, PASS, STALKS } from './constants';
import { payOut, tellCanopy } from './effects';
import { checkpoint, initialStalk, liveStalk, owedEffects, paidAfter, readStalk, stalkView } from './growth';
import type { StalkDoc, StalkView } from './types';
import { careFrom } from './window';

export interface Growing { item: CareItem; live: StalkDoc; view: StalkView; bed: Bed; archived: boolean }
export interface Garden {
  me: Member;
  partner: Member | null;
  members: MemberId[];
  myOtter: string;
  partnerName: string;
  today: LocalDay;
  /** server time, refreshed every few seconds */
  at: number;
  entries: CareEntry[];
  /** live holdfasts, by item id */
  live: Growing[];
  find(id: string): Growing | undefined;
  /** stalks that ever reached the light, archived ones included: the width of the Float */
  canopyCount: number;
  /** the local cache is still being read */
  loading: boolean;
  /** the kit has had its first look around; before that nothing is called "new" */
  ready: boolean;
  /** one checkpoint pass, after the kit has settled */
  refresh(): Promise<void>;
}

const expected = (error: unknown): boolean => error instanceof ConflictError || error instanceof OfflineError;

/** A clock for the undo window and the 24-hour rule. It rests while the page is hidden. */
function useSlowClock(everyMs: number): [number, () => void] {
  const [at, setAt] = useState(() => now());
  const tick = useCallback(() => setAt(now()), []);
  useEffect(() => {
    const beat = (): void => { if (document.visibilityState !== 'hidden') tick(); };
    const timer = setInterval(beat, everyMs);
    document.addEventListener('visibilitychange', beat);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', beat); };
  }, [everyMs, tick]);
  return [at, tick];
}

export function useGardenData(): Garden {
  const me = useMe();
  const partner = usePartner();
  const myOtter = useMyOtter()?.name || me.name;
  const partnerName = usePartnerOtter()?.name || partner?.name || '';
  const today = useToday();
  const { online, syncing } = useConnection();
  const [clock, tick] = useSlowClock(10_000);
  const { docs, loading: stalksLoading } = useCollection<StalkDoc>(STALKS);
  const allItems = useCareItems({ owner: 'raft', module: ID, includeArchived: true });

  const stalks = useMemo(() => docs.flatMap((d) => { const s = readStalk(d.data); return s ? [s] : []; }), [docs]);
  const members = useMemo(() => (partner ? [me.id, partner.id] : [me.id]), [me.id, partner]);
  const from = useMemo(() => {
    const open = new Set(allItems.filter((i) => !i.archivedAt).map((i) => i.id));
    const firstOfMonth = `${today.slice(0, 7)}-01`;
    return careFrom(stalks.filter((s) => open.has(s.itemId)), `${day.add(firstOfMonth, -1).slice(0, 7)}-01`, today, (d) => day.add(d, -1));
  }, [stalks, allItems, today]);
  // Four weeks for the bead string come from the same range: the kit holds this month and the last one anyway.
  const entries = useCareRange(from, today);

  // An entry can be newer than the last tick of the clock.
  const at = useMemo(() => Math.max(clock, now()), [clock, entries, docs]); // eslint-disable-line react-hooks/exhaustive-deps
  const growing = useMemo<Growing[]>(() => {
    const byId = new Map(stalks.map((s) => [s.itemId, s]));
    return allItems.map((item) => {
      const kept = byId.get(item.id) ?? initialStalk(item, item.acceptedBy?.[0] ?? me.id, item.createdAt, day.key(item.createdAt));
      const live = item.archivedAt ? kept : liveStalk(kept, { entries, members, now: at });
      return { item, live, view: stalkView(live, me.id, partner !== null), bed: bedOf({ item, live, entries, me: me.id, today, now: at }), archived: item.archivedAt !== undefined };
    });
  }, [allItems, stalks, entries, members, at, me.id, partner, today]);
  const live = useMemo(() => growing.filter((g) => !g.archived).sort((a, b) => (a.item.id < b.item.id ? -1 : 1)), [growing]);
  const canopyCount = useMemo(() => {
    const up = new Set(stalks.filter((s) => s.canopyAt !== undefined).map((s) => s.itemId));
    for (const g of live) if (g.view.stage === 'canopy') up.add(g.item.id);
    return up.size;
  }, [stalks, live]);
  // Stalks without a single item can only mean that the kit's list is still on its way.
  const loading = stalksLoading || (stalks.length > 0 && allItems.length === 0);

  const [ready, setReady] = useState(false);
  useEffect(() => {
    let on = true;
    const done = (): void => { if (on) setReady(true); };
    const timer = setTimeout(done, PASS.readyMs);
    void settle().then(done, done);
    return () => { on = false; clearTimeout(timer); };
  }, []);

  // ---- checkpoints -------------------------------------------------------------------------------------------
  const latest = useRef({ growing, entries, members, online, syncing, me, partner });
  latest.current = { growing, entries, members, online, syncing, me, partner };
  const running = useRef(false);

  const pass = useCallback(async (): Promise<void> => {
    if (running.current) return;
    running.current = true;
    try {
      const l = latest.current;
      // While months are still arriving, an older one could be skipped for good. The next trigger tries again.
      if (!l.online || l.syncing) return;
      for (const { item, archived } of l.growing) {
        const doc = db.get<StalkDoc>(STALKS, item.id);
        if (!doc) {
          if (archived || now() - item.createdAt < ORPHAN_MS) continue;
          await db.set<StalkDoc>(STALKS, item.id, initialStalk(item, item.acceptedBy?.[0] ?? l.me.id, item.createdAt, day.key(item.createdAt)), { ifRev: 0 }).catch(unlessExpected);
          continue;
        }
        const kept = readStalk(doc.data);
        if (!kept || doc.pending) continue;
        const input = { entries: l.entries, members: l.members };
        if (!archived && checkpoint(kept, { ...input, now: now() }).stalk !== kept) {
          let reached = false;
          const stored = await change(item.id, (base) => {
            const next = checkpoint(base, { ...input, now: now() });
            reached = next.reached;
            return next.stalk;
          });
          // `reached` is from the attempt the server accepted: an earlier one of the same call left no trace.
          if (stored && reached && l.partner) tellCanopy(item.id, item.title);
        }
        await settleUp(item.id, item.title);
      }
    } catch (error) {
      console.warn(`[${ID}] a checkpoint did not finish; it will be tried again`, error);
    } finally {
      running.current = false;
    }
  }, []);

  useEffect(() => {
    if (!ready || loading || !online || syncing) return;
    const soon = setTimeout(() => void pass(), PASS.quietMs);
    const beat = setInterval(() => { if (document.visibilityState !== 'hidden') void pass(); }, PASS.everyMs);
    return () => { clearTimeout(soon); clearInterval(beat); };
  }, [ready, loading, online, syncing, entries, pass]);

  const refresh = useCallback(async () => {
    await settle().catch(() => undefined);
    tick();
    await pass();
  }, [pass, tick]);
  const find = useCallback((id: string) => growing.find((g) => g.item.id === id), [growing]);

  return useMemo(
    () => ({ me, partner, members, myOtter, partnerName, today, at, entries, live, find, canopyCount, loading, ready, refresh }),
    [me, partner, members, myOtter, partnerName, today, at, entries, live, find, canopyCount, loading, ready, refresh],
  );
}

/** Thrown inside an update to abort it: the stalk went away or cannot be read. */
class NoStalk extends Error {}
const unlessExpected = (error: unknown): undefined => { if (!expected(error)) throw error; };

/** Compare-and-set on one stalk. False when it has to wait for the next pass. */
async function change(itemId: string, next: (stalk: StalkDoc) => StalkDoc): Promise<boolean> {
  try {
    await db.update<StalkDoc>(STALKS, itemId, (cur) => {
      const base = readStalk(cur);
      if (!base || !cur) throw new NoStalk();
      const after = next(base);
      return after === base ? cur : after;
    });
    return true;
  } catch (error) {
    if (expected(error) || error instanceof NoStalk) return false;
    throw error;
  }
}

/** Pays what the stored stalk has earned, then writes down that it is paid. */
async function settleUp(itemId: string, title: string): Promise<void> {
  const stalk = readStalk(db.get<StalkDoc>(STALKS, itemId)?.data);
  const owed = stalk ? owedEffects(stalk) : [];
  if (!stalk || owed.length === 0) return;
  await payOut(owed, stalk, title);
  await change(itemId, (base) => (owedEffects(base).length ? { ...base, paid: paidAfter(base.paid, owed) } : base));
}

export const GardenContext = createContext<Garden | null>(null);
export function useGarden(): Garden {
  const garden = useContext(GardenContext);
  if (!garden) throw new Error(`${ID}: no garden here`);
  return garden;
}
export const bedsOf = (live: readonly Growing[]): Growing[] => [...live].sort((a, b) => byBed(a.bed, b.bed));
