// Joins the kit's hooks with this module's own three collections, and does the quiet work: pruning, sweeping, resuming.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { db, now, useCollection, useConnection, useDoc, useMe, usePartner } from '@/core/sdk';
import type { ContentIndex, HeroBuild, Id, ItemInstance, MemberId } from '@/kits/rpg-engine';
import { useCampaign, useEquipped, useItems, useMaterials, useParty, useStations } from '@/kits/rpg-save';
import { resumeDelivery } from './actions';
import { COPY } from './copy';
import type { Bag, Gear, Stats } from './gear-context';
import { viewMaterial } from './logic/adapt';
import { staleMarks, tray, wornUids } from './logic/bag';
import type { Marks, Worn } from './logic/bag';
import { whatIf } from './logic/compare';
import { DELIVERIES, expired, openOf, readDelivery } from './logic/delivery';
import type { DeliveryDoc } from './logic/delivery';

const SEEN = 'rpg-gear.seen';
const PACKS = 'rpg-gear.packs';
const DOC_V = 1;
export const PACK_SLOTS = 3;
interface SeenDoc { v: number; uids?: Record<string, 1>; pins?: Record<string, 1>; twins?: Record<Id, number> }
interface PackDoc { v: number; memberId: MemberId; slots: (Id | null)[]; updatedAt: number }

const NONE: Marks = {};
const NO_TWINS: Readonly<Record<Id, number>> = {};
const NOBODY = '-';

/** Online, with a moment of patience: a socket that is still opening is not an outage. */
const GRACE_MS = 2500;
function useSignal(): boolean {
  const { online } = useConnection();
  const [out, setOut] = useState(false);
  useEffect(() => {
    if (online) { setOut(false); return; }
    const timer = setTimeout(() => setOut(true), navigator.onLine ? GRACE_MS : 0);
    return () => clearTimeout(timer);
  }, [online]);
  return online || !out;
}

function useBag(hero: HeroBuild | undefined, all: ItemInstance[]): Bag | null {
  const id = hero?.memberId ?? NOBODY;
  const worn: Worn = useEquipped(id);
  const stock = useMaterials(id);
  const items = useMemo(() => all.filter((i) => i.ownerId === id), [all, id]);
  return useMemo(() => (hero ? { hero, items, worn, wornSet: wornUids(worn), stock } : null), [hero, items, worn, stock]);
}

/** null until I have a Tender. */
export function useGearState(c: ContentIndex): Gear | null {
  const person = useMe();
  const other = usePartner();
  const { campaign } = useCampaign();
  const party = useParty();
  const { workbench } = useStations();
  const online = useSignal();
  const { online: connected } = useConnection();
  const me = person.id;

  const all = useItems();
  const mine = useBag(party.me, all);
  const theirs = useBag(other ? party.partner : undefined, all);
  const partnerId = other?.id ?? null;
  const partnerName = party.partner?.name ?? other?.name ?? '';

  // ---- my own marks. Written with `private` every time: it counts only when a write creates the document.
  const { data: seenDoc, loading: seenLoading } = useDoc<SeenDoc>(SEEN, me);
  const canMark = (seenDoc?.v ?? DOC_V) <= DOC_V;
  const mark = useCallback((patch: { uids?: Record<string, 1 | null>; pins?: Record<string, 1 | null>; twins?: Record<Id, number> }): void => {
    if (canMark) void db.merge(SEEN, me, { v: DOC_V, ...patch }, { private: true });
  }, [canMark, me]);
  const seen = seenDoc?.uids ?? NONE;
  const pins = seenDoc?.pins ?? NONE;

  const { docs } = useCollection(DELIVERIES);
  const deliveries = useMemo(() => docs.map((d) => readDelivery(d.data)).filter((d): d is DeliveryDoc => d !== null), [docs]);

  const { data: packDoc } = useDoc<PackDoc>(PACKS, me);
  const packs = useMemo(() => Array.from({ length: PACK_SLOTS }, (_, i) => packDoc?.slots?.[i] ?? null), [packDoc]);

  // ---- once per visit: forget what left, sweep what was told long since
  const swept = useRef(false);
  useEffect(() => {
    if (swept.current || seenLoading || !campaign || !mine?.items.length) return;
    swept.current = true;
    const [uids, kept] = [staleMarks(seen, mine.items), staleMarks(pins, mine.items)];
    const nulls = (list: string[]): Record<string, null> => Object.fromEntries(list.map((uid) => [uid, null]));
    if (uids.length || kept.length) mark({ uids: nulls(uids), pins: nulls(kept) });
  }, [seenLoading, campaign, mine, seen, pins, mark]);
  // what is on my back is no surprise any more, whoever put it there and wherever
  useEffect(() => {
    if (seenLoading || !mine) return;
    const fresh = [...mine.wornSet].filter((uid) => !seen[uid]);
    if (fresh.length) mark({ uids: Object.fromEntries(fresh.map((uid) => [uid, 1 as const])) });
  }, [seenLoading, mine, seen, mark]);
  const old = useMemo(() => expired(deliveries, me, now()), [deliveries, me]);
  useEffect(() => { for (const d of old) void db.del(DELIVERIES, d.id); }, [old]);

  // ---- a delivery that was cut short goes on as soon as there is a signal
  const heroName = party.me?.name ?? person.name;
  const latest = useRef({ deliveries, heroName, c });
  useEffect(() => { latest.current = { deliveries, heroName, c }; });
  const hasOpen = openOf(deliveries, me).length > 0;
  useEffect(() => {
    if (!connected || !hasOpen) return;
    void (async () => {
      const { heroName: hero, c: index } = latest.current;
      for (const d of openOf(latest.current.deliveries, me)) {
        try {
          await resumeDelivery(d, hero, (id) => viewMaterial(id, index).said);
        } catch (err) {
          // still open; the next visit or the next signal takes it up again
          if (import.meta.env.DEV) console.warn('[rpg-gear] a delivery is still on its way', err);
          return;
        }
      }
    })();
  }, [connected, hasOpen, me]);

  const [holds, setHolds] = useState(0);
  const hold = useCallback((on: boolean) => setHolds((n) => n + (on ? 1 : -1)), []);

  const knacks = campaign?.knacks;
  const seed = campaign?.seed ?? '';
  const seatA = campaign?.seats.a ?? null;
  return useMemo<Gear | null>(() => {
    if (!mine) return null;
    const nameOf = (id: MemberId): string =>
      (id === me ? mine.hero.name : id === partnerId ? partnerName : '') || 'somebody';
    const bagOf = (whose: 'mine' | 'theirs'): [Bag | null, Bag | null] => (whose === 'mine' ? [mine, theirs] : [theirs, mine]);
    return {
      c, me, mine, theirs, partnerName, level: party.level, seed, knacks: knacks ?? [], seatA, workbench: workbench.level,
      alone: !partnerId ? 'unpaired' : !theirs ? 'no-tender' : null, online,
      statsOf: (id): Stats | undefined => {
        const s = party.stats(id);
        return s && { poise: s.maxPoise, power: s.power, ward: s.ward, twins: s.twinActive ?? [], cherished: Boolean(s.cherished) };
      },
      name: (id) => (id === me ? COPY.you : nameOf(id)), heroName: nameOf,
      seen, pins, twinsSeen: seenDoc?.twins ?? NO_TWINS, marksReady: !seenLoading,
      tray: seenLoading ? [] : tray({ items: mine.items, deliveries, seen, worn: mine.wornSet, me }),
      deliveries, packs,
      markSeen: (uids) => {
        const fresh = uids.filter((uid) => !seen[uid]);
        if (fresh.length) mark({ uids: Object.fromEntries(fresh.map((uid) => [uid, 1 as const])) });
      },
      forget: (uid) => mark({ uids: { [uid]: null }, pins: { [uid]: null } }),
      setPin: (uid, on) => mark({ pins: { [uid]: on ? 1 : null } }),
      markTwin: (id) => mark({ twins: { [id]: now() } }),
      dropBundle: (id) => { void db.del(DELIVERIES, id); },
      setPacks: (slots) => {
        if ((packDoc?.v ?? DOC_V) > DOC_V) return;
        void db.set(PACKS, me, { v: DOC_V, memberId: me, slots, updatedAt: now() });
      },
      diff: (whose, slot, candidate) => {
        const [bag, across] = bagOf(whose);
        return bag ? whatIf({ hero: bag.hero, level: party.level, knacks: knacks ?? [], worn: bag.worn, partnerWorn: across?.worn ?? {}, c, slot, candidate }) : [];
      },
      held: holds > 0, hold,
    };
  }, [c, me, mine, theirs, partnerId, partnerName, party, seed, knacks, seatA, workbench.level, online, seen, pins, seenDoc, seenLoading, deliveries,
    packs, packDoc, holds, hold, mark]);
}
