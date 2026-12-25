// A price. When the purse holds less it fades and says so in words; it never turns red.
import { type ReactElement } from 'react';
import { CurrencyIcon, cx } from '@/core/ui';
import { num } from '@/core/copy';
import { useWallet } from '../hooks';
import { t } from '../strings';

export function PriceTag({ currency, amount }: { currency: 'shells' | 'pearls'; amount: number }): ReactElement {
  const wallet = useWallet();
  const short = wallet.ready && wallet[currency] < amount;
  const vars = { amount: num(amount), n: amount };
  const label = short
    ? t(currency === 'shells' ? 'aria.price.short.shells' : 'aria.price.short.pearls', vars)
    : t(currency === 'shells' ? 'aria.wallet.shells' : 'aria.wallet.pearls', vars);
  return (
    <span role="img" aria-label={label} className={cx('nums inline-flex items-center gap-1 font-extrabold', short && 'opacity-50')}>
      <CurrencyIcon kind={currency} size={18} />
      {num(amount)}
    </span>
  );
}
