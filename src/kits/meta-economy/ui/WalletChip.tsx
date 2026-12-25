// The balance pill. Reward chips fly to it; it counts up when the purse grows and drops without a fuss.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { CurrencyIcon, cx } from '@/core/ui';
import { useReducedMotion } from '@/core/fx';
import { useSpace } from '@/core/sdk';
import { go } from '@/core/nav';
import { useWallet } from '../hooks';
import { t } from '../strings';
import { amountText } from './amount';
import { registerAnchor } from './anchors';
import './economy.css';

const COUNT_MS = 400;

/** The number on its way to `value`: rises over 400 ms, falls at once. */
export function useCountUp(value: number, ready = true): number {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  const known = useRef(false);
  useEffect(() => {
    const start = from.current;
    if (!ready || !known.current || reduced || value <= start) {
      known.current = ready;
      from.current = value;
      setShown(value);
      return;
    }
    let frame = 0;
    const began = performance.now();
    const step = (at: number): void => {
      const p = Math.min(1, Math.max(0, (at - began) / COUNT_MS));
      const now = Math.round(start + (value - start) * (1 - (1 - p) ** 3));
      from.current = now;
      setShown(now);
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, ready, reduced]);
  return shown;
}

export function WalletChip({ currency, onPress }: { currency: 'shells' | 'pearls'; onPress?: () => void }): ReactElement | null {
  const wallet = useWallet();
  const solo = (useSpace()?.members.length ?? 1) < 2;
  const amount = wallet[currency];
  const shown = useCountUp(amount, wallet.ready);
  const ref = useRef<HTMLButtonElement>(null);
  const before = useRef<number | null>(null);
  const [bump, setBump] = useState(false);
  const hidden = currency === 'pearls' && solo;

  useEffect(() => (ref.current ? registerAnchor(currency, ref.current) : undefined), [currency, hidden]);
  useEffect(() => {
    if (!wallet.ready) return;
    const grew = before.current !== null && amount > before.current;
    before.current = amount;
    if (!grew) return;
    setBump(true);
    const timer = setTimeout(() => setBump(false), currency === 'pearls' ? 1200 : 220);
    return () => clearTimeout(timer);
  }, [amount, wallet.ready, currency]);

  if (hidden) return null;
  const label = currency === 'shells' ? t('aria.wallet.shells', { amount: amountText(amount), n: amount }) : t('aria.wallet.pearls', { amount: amountText(amount), n: amount });
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      data-tone={currency === 'shells' ? 'shell' : 'pearl'}
      data-bump={bump}
      data-glow={bump && currency === 'pearls'}
      onClick={onPress ?? (() => go('/purse'))}
      className="eco-wallet inline-flex min-h-11 min-w-11 items-center justify-center rounded-pill"
    >
      <span className={cx('inline-flex h-8 items-center gap-1.5 rounded-pill bg-tone-soft px-2.5 font-extrabold text-tone', !wallet.ready && 'opacity-60')}>
        <CurrencyIcon kind={currency} size={18} />
        <span className="nums leading-none">{amountText(shown)}</span>
      </span>
    </button>
  );
}
