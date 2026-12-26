// The opening of one waiting thing over the home screen: `g.<giftId>` with the goods kit, `p.<parcelId>` with
// PaperReveal (spec 3.4). A key that is not in my pocket leads to Kept, or home with a line that says so.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { getFeature } from '@/core/registry';
import { db, now, useMe, useMembers } from '@/core/sdk';
import { toast } from '@/core/ui';
import { GiftReveal, getItem, getOwned, useGoodsReady, usePocket } from '@/kits/pet-goods-kit';
import type { OwnedItem } from '@/kits/pet-goods-kit';
import { S } from '../content/strings';
import { C, useLoaded, useOpened, useParcels } from '../data';
import { keptId, parcelState, parseOpenKey } from '../logic/parcels';
import type { KeptDoc } from '../types';
import { PaperReveal } from '../ui/PaperReveal';

/** A gift may still be on its way from the server when a notification opens the app. */
const GIFT_GRACE_MS = 2_500;
const PAPER_COLLS = [C.parcels, C.opened, C.kept];

const targetOf = (itemId: string): 'pet-wardrobe' | 'pet-holt' | null => {
  const kind = getItem(itemId)?.kind;
  const id = kind === 'wearable' ? 'pet-wardrobe' : kind === 'decor' || kind === 'blanket' ? 'pet-holt' : null;
  return id && getFeature(id) ? id : null;
};

export function Opening({ openKey }: { openKey: string }): ReactNode {
  const what = useMemo(() => parseOpenKey(openKey), [openKey]);
  if (what?.kind === 'gift') return <GiftOpening id={what.id} />;
  return <PaperOpening id={what?.id ?? ''} />;
}

function useLeave(): { open: boolean; close(): void; home(): void } {
  const nav = useNav();
  const [open, setOpen] = useState(true);
  return {
    open,
    close: () => { setOpen(false); nav.back(); },
    home: () => { nav.go('/', { replace: true }); toast(S.open.gone); },
  };
}

function GiftOpening({ id }: { id: string }): ReactNode {
  const nav = useNav();
  const leave = useLeave();
  const ready = useGoodsReady();
  const gift = usePocket().find((g) => g.id === id);
  const seen = useRef(gift);
  if (gift) seen.current = gift;
  const lost = ready && seen.current === undefined;
  const { home } = leave;
  const go = useRef(home);
  go.current = home;
  useEffect(() => {
    if (!lost) return;
    const t = setTimeout(() => go.current(), GIFT_GRACE_MS);
    return () => clearTimeout(t);
  }, [lost]);
  const items = (seen.current?.ownedIds ?? []).flatMap((owned) => getOwned(owned) ?? []);
  const use = (owned: OwnedItem): void => {
    const target = targetOf(owned.itemId);
    // The Holt opens the right room with the piece in paw; its `item=` finds only pieces already on show.
    if (target) nav.open(target, target === 'pet-wardrobe' ? `/?item=${encodeURIComponent(owned.itemId)}` : `/?place=${encodeURIComponent(owned.id)}`);
  };
  return (
    <GiftReveal giftId={id} open={leave.open && seen.current !== undefined} onClose={leave.close}
      {...(items.length > 0 && items.every((o) => targetOf(o.itemId) !== null) ? { onUse: use } : {})} />
  );
}

function PaperOpening({ id }: { id: string }): ReactNode {
  const nav = useNav();
  const me = useMe();
  const members = useMembers();
  const leave = useLeave();
  const loaded = useLoaded(PAPER_COLLS);
  const parcel = useParcels().find((p) => p.id === id);
  const opened = useOpened().get(id);
  // Decided once, on the way in: opening it here must not count as "already opened".
  const [verdict, setVerdict] = useState<'here' | 'gone' | null>(null);
  const waiting = parcel !== undefined && parcelState(parcel.data, opened, me.id, now()) === 'in-pocket';
  useEffect(() => {
    if (verdict !== null || !loaded) return;
    if (waiting) { setVerdict('here'); return; }
    setVerdict('gone');
    const kept = db.get<KeptDoc>(C.kept, keptId(id, 0))?.data;
    if (kept) nav.go(kept.kind === 'coupon' ? '/kept?tab=coupons' : '/kept', { replace: true });
    else leave.home();
  }, [verdict, loaded, waiting, id, nav, leave]);
  if (verdict !== 'here' || !parcel) return null;
  return <PaperReveal parcel={parcel} giver={members.find((m) => m.id === parcel.data.from) ?? null} open={leave.open} onClose={leave.close} />;
}
