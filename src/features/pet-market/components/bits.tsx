// Small shared pieces: the wallet pill, a price inside a button, and the offline line.
import { WifiOff } from 'lucide-react';
import type { ReactNode, Ref } from 'react';
import { useWallet } from '@/core/services';
import { Currency, CurrencyIcon, EmptyState, Button, Screen } from '@/core/ui';
import { useNav } from '@/core/nav';
import { ItemArt } from '@/kits/pet-goods-kit';
import { COPY } from '../content/copy';

export function WalletPill({ ref }: { ref?: Ref<HTMLSpanElement> }): ReactNode {
  const { shells, pearls } = useWallet();
  return (
    <span ref={ref} data-testid="wallet" role="img" aria-label={COPY.wallet(shells, pearls)}
      className="flex max-w-[136px] flex-wrap items-center justify-end gap-x-2 rounded-card bg-surface px-2.5 py-1 shadow-card">
      <Currency kind="shells" amount={shells} size="sm" />
      <Currency kind="pearls" amount={pearls} size="sm" />
    </span>
  );
}

/** 'Get it for me · 60' and the currency glyph. The amount is spoken with its unit. `stacked` is for narrow buttons. */
export function PricedLabel({ text, price, currency, stacked = false }: { text: string; price: number; currency: 'shells' | 'pearls'; stacked?: boolean }): ReactNode {
  if (stacked) {
    return (
      <span className="flex flex-col items-center leading-tight">
        <span className="[overflow-wrap:anywhere]">{text}</span>
        <span className="inline-flex items-center gap-1 text-sm tabular-nums"><span className="sr-only">, </span>{price}<span className="sr-only"> {currency === 'shells' ? 'Shells' : 'Pearls'}</span><CurrencyIcon kind={currency} size={16} /></span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5">
      <span>{text} · {price}<span className="sr-only"> {currency === 'shells' ? 'Shells' : 'Pearls'}</span></span>
      <CurrencyIcon kind={currency} size={18} />
    </span>
  );
}

export function OfflineBanner(): ReactNode {
  return (
    <p role="status" className="flex items-center gap-2 rounded-control bg-warn-soft px-3 py-2 text-sm text-ink">
      <WifiOff size={16} aria-hidden="true" className="shrink-0" />{COPY.offline}
    </p>
  );
}

export function UnknownItem(): ReactNode {
  const nav = useNav();
  return (
    <Screen title={COPY.title} back={() => nav.go('/', { replace: true })} actions={<WalletPill />}>
      <EmptyState icon="🐚" title={COPY.unknown} action={<Button onClick={() => nav.go('/', { replace: true })}>{COPY.back}</Button>} />
    </Screen>
  );
}

/** Art on a quiet plate, for rows. */
export function ArtTile({ itemId, variant, size = 64 }: { itemId: string; variant?: string; size?: number }): ReactNode {
  return (
    <span className="flex shrink-0 items-center justify-center rounded-control bg-surface-2 p-1">
      <ItemArt itemId={itemId} size={size} decorative {...(variant ? { variant } : {})} />
    </span>
  );
}
