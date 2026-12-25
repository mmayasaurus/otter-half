// Small pieces: rarity, price, and the plate every picture sits on.
import type { ReactNode } from 'react';
import { useWallet } from '@/core/services';
import { Currency, cx } from '@/core/ui';
import { shortBy } from '../logic/buyRules';
import { S } from '../strings';
import type { PriceTagProps, Rarity, RarityDotProps } from '../types';

const SHAPES: Record<Rarity, { d: string; tone: string }> = {
  common: { d: 'M8 3a5 5 0 1 0 0 10a5 5 0 1 0 0-10Z', tone: 'text-ink-3' },
  uncommon: { d: 'M8 1.8L14.2 8L8 14.2L1.8 8Z', tone: 'text-good' },
  rare: { d: 'M8 1.2l2 4.6 5 .5-3.8 3.3 1.1 4.9L8 11.9l-4.3 2.6 1.1-4.9L1 6.3l5-.5Z', tone: 'text-pearl' },
  treasure: { d: 'M8 .4C8.7 5.2 10.8 7.3 15.6 8C10.8 8.7 8.7 10.8 8 15.6C7.3 10.8 5.2 8.7 .4 8C5.2 7.3 7.3 5.2 8 .4Z', tone: 'text-shell' },
};

/** The shape carries the meaning; the word is there for screen readers, and for everybody with `label`. */
export function RarityDot({ rarity, label = false, size = 12, className }: RarityDotProps): ReactNode {
  const s = SHAPES[rarity];
  return (
    <span className={cx('inline-flex items-center gap-1.5', className)}>
      <svg viewBox="0 0 16 16" width={size} height={size} className={cx('shrink-0', s.tone)} aria-hidden="true" focusable="false"><path d={s.d} fill="currentColor" /></svg>
      <span className={label ? 'text-sm text-ink-2' : 'sr-only'}>{S.rarity[rarity]}</span>
    </span>
  );
}

export function PriceTag({ price, affordable = true, className }: PriceTagProps): ReactNode {
  const wallet = useWallet();
  const kind = price.pearls !== undefined ? 'pearls' : 'shells';
  const amount = price.pearls ?? price.shells;
  if (amount === undefined) return null;
  const short = affordable ? 0 : shortBy(price, wallet);
  return (
    <span className={cx('inline-flex items-center', !affordable && 'text-ink-3', className)}>
      <Currency kind={kind} amount={amount} size="sm" {...(affordable ? {} : { className: '!text-ink-3' })} />
      {short > 0 && <span className="sr-only">, {S.needMore(short)}</span>}
    </span>
  );
}

/** Art sits on this, so the fixed illustration colours read in both themes. */
export function Plate({ children, className }: { children: ReactNode; className?: string }): ReactNode {
  return <span className={cx('flex items-center justify-center rounded-control bg-surface-2', className)}>{children}</span>;
}
