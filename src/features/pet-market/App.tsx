import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { rewards } from '@/core/services';
import { toast } from '@/core/ui';
import { useCovePresence } from '@/kits/pet-cove-kit';
import { getItem, toggleWish, useWishes } from '@/kits/pet-goods-kit';
import { UnknownItem } from './components/bits';
import { COPY } from './content/copy';
import { useMarket } from './hooks/useMarket';
import type { Market } from './hooks/useMarket';
import { useQuery } from './hooks/useQuery';
import { useWrapRecovery } from './hooks/wrap';
import { WELCOME_SHELLS } from './logic/constants';
import { Asks } from './screens/Asks';
import { GiftComposer } from './screens/GiftComposer';
import { ItemSheet } from './screens/ItemSheet';
import { Staples } from './screens/Staples';
import { Stall } from './screens/Stall';
import { Wishes } from './screens/Wishes';

/** Members whose basket was already looked for since the app started. The key on the server is what makes it once. */
const greeted = new Set<string>();

function useWelcomeBasket(atStall: boolean, meId: string): boolean {
  const [got, setGot] = useState(false);
  useEffect(() => {
    if (!atStall || greeted.has(meId)) return;
    greeted.add(meId);
    rewards.grant({ feature: 'pet-market', reason: COPY.stall.welcomeReason, shells: WELCOME_SHELLS, key: `pet-market:welcome:${meId}` })
      .then((r) => { if (r.shells > 0) setGot(true); })
      .catch((error: unknown) => { greeted.delete(meId); console.warn('[pet-market] the welcome basket did not arrive', error); });
  }, [atStall, meId]);
  return got;
}

/** A wished wearable that reached my wardrobe another way (a voyage, a crate) needs no wish any more. */
function useWishTidy(m: Market): void {
  const raw = useWishes(m.me.id);
  const tidied = useRef(new Set<string>());
  const { ready, ctx } = m;
  useEffect(() => {
    if (!ready) return;
    for (const id of raw) {
      if (tidied.current.has(id) || getItem(id)?.kind !== 'wearable' || !ctx.owns(id, ctx.me)) continue;
      tidied.current.add(id);
      toggleWish(id).catch((error: unknown) => console.warn('[pet-market] an old wish stayed', error));
    }
  }, [ready, raw, ctx]);
}

export default function App(): ReactNode {
  const nav = useNav();
  const m = useMarket();
  const query = useQuery();
  useCovePresence();
  const welcomed = useWelcomeBasket(nav.match('/') !== null, m.me.id);
  useWishTidy(m);
  useWrapRecovery(m.partner?.id ?? null, useCallback(() => toast(COPY.gift.undone, { tone: 'warn', key: 'pet-market:undone' }), []));

  // Back from a cold deep link lands on '/item' or '/gift': on to the module that sent me here, or to the stall.
  const from = query.get('from');
  const sender = useRef<string | null>(null);
  if (from && /^[a-z]+(-[a-z]+)+$/.test(from)) sender.current = from;
  const half = nav.match('/item') !== null || nav.match('/gift') !== null;
  useEffect(() => {
    if (!half) return;
    const to = sender.current;
    sender.current = null;
    if (to) nav.open(to, '/', { replace: true });
    else nav.go('/', { replace: true });
  }, [half, nav]);

  if (half) return null;
  if (nav.match('/')) return <Stall m={m} welcomed={welcomed} />;
  if (nav.match('/staples')) return <Staples m={m} />;
  if (nav.match('/wishes')) return <Wishes m={m} />;
  if (nav.match('/pearls')) return <Asks />;
  const item = nav.match('/item/:itemId');
  if (item?.itemId) return <ItemSheet key={item.itemId} m={m} itemId={item.itemId} />;
  const gift = nav.match('/gift/:itemId');
  if (gift?.itemId) return <GiftComposer key={gift.itemId} m={m} itemId={gift.itemId} />;
  return <UnknownItem />;
}
