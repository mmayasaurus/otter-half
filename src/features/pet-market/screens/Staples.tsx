// The basics that are always in stock (spec 3.2).
import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { EmptyState, Screen, SegmentedControl, Skeleton } from '@/core/ui';
import { getItem } from '@/kits/pet-goods-kit';
import { OfflineBanner, WalletPill } from '../components/bits';
import { KeeperPortrait } from '../components/Keeper';
import { StallGrid } from '../components/StallGrid';
import { COPY } from '../content/copy';
import { useHearts } from '../hooks/useHearts';
import type { Market } from '../hooks/useMarket';
import { useQuery, withQuery } from '../hooks/useQuery';

export function Staples({ m }: { m: Market }): ReactNode {
  const nav = useNav();
  const { ctx, partner, ready } = m;
  const hearts = useHearts(ctx.myWishes);
  const kind = useQuery().get('kind') === 'holt' ? 'holt' : 'wear';
  const slots = useMemo(() => ctx.staples.flatMap((id) => { const def = getItem(id); return def ? [def] : []; })
    .filter((d) => (d.kind === 'wearable') === (kind === 'wear'))
    .sort((a, b) => (a.price?.shells ?? 0) - (b.price?.shells ?? 0) || a.name.localeCompare(b.name))
    .map((d) => ({ itemId: d.id })), [ctx.staples, kind]);
  return (
    <Screen title={COPY.staples.title} subtitle={COPY.staples.subtitle} actions={<WalletPill />} {...(ctx.online ? {} : { headerExtra: <OfflineBanner /> })}>
      <div className="flex flex-col gap-4">
        <SegmentedControl<'wear' | 'holt'> label={COPY.staples.kinds} value={kind} onChange={(k) => nav.go(`/staples?kind=${k}`, { replace: true })}
          options={[{ value: 'wear', label: COPY.staples.wear }, { value: 'holt', label: COPY.staples.holt }]} />
        {!ready ? <div className="grid grid-cols-2 gap-3"><Skeleton variant="card" height={168} /><Skeleton variant="card" height={168} /></div>
          : slots.length ? <StallGrid slots={slots} ctx={ctx} partner={partner} onHeart={hearts.toggle} onOpen={(id, variant) => nav.go(withQuery(`/item/${id}`, { variant }))} />
            : <EmptyState icon={<KeeperPortrait keeper="marigold" />} title={COPY.staples.empty} />}
      </div>
      {hearts.sheet}
    </Screen>
  );
}
