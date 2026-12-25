// Where the kit's Pearl ask notifications lead: the asks alone, until the Pearl shelf itself is built (spec 11.7).
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { Button, EmptyState, Screen } from '@/core/ui';
import { AskCard, useAsks } from '@/kits/pet-goods-kit';
import { WalletPill } from '../components/bits';
import { COPY } from '../content/copy';
import { MARKET_CTX } from '../hooks/useMarket';

export function Asks(): ReactNode {
  const nav = useNav();
  const { incoming, outgoing } = useAsks();
  const asks = [...incoming, ...outgoing];
  return (
    <Screen title={COPY.asks.title} subtitle={COPY.asks.subtitle} actions={<WalletPill />}>
      {asks.length === 0
        ? <EmptyState icon="🫧" title={COPY.asks.empty} body={COPY.asks.emptyBody} action={<Button onClick={() => nav.go('/')}>{COPY.back}</Button>} />
        : <div className="flex flex-col gap-3">{asks.map((a) => <AskCard key={a.id} ask={a} ctx={MARKET_CTX} />)}</div>}
    </Screen>
  );
}
