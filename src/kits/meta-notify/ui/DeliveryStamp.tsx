// How far a bottle has got (spec 3.4, 4.10). It never says "read" or "seen", because nobody is told that.
import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { cx } from '@/core/ui';
import { useReducedMotion } from '@/core/fx';
import { useOnline } from '../store/hooks';
import { t } from '../strings';
import type { DeliveryState } from '../types';
import { StampArt } from './art';

export interface DeliveryStampProps {
  state: DeliveryState;
  /** 'sm' 14 px (default) or 'md' 18 px. */
  size?: 'sm' | 'md';
  /** Show the words beside the glyph. */
  label?: boolean;
}

const WORDS = { sending: 'stamp.sending', 'on-raft': 'stamp.raft', 'on-their-device': 'stamp.phone' } as const;

export function DeliveryStamp({ state, size = 'sm', label = false }: DeliveryStampProps) {
  const still = useReducedMotion();
  const online = useOnline();
  const [told, setTold] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const words = state === 'sending' && !online ? t('stamp.sea') : t(WORDS[state]);
  const hold = (): void => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setTold(true);
      timer.current = setTimeout(() => setTold(false), 2_500);
    }, 450);
  };
  const letGo = (): void => {
    if (!told) clearTimeout(timer.current);
  };

  const moves = still
    ? { opacity: 1 }
    : state === 'sending' ? { y: [0, -2, 0] } : state === 'on-raft' ? { scaleY: [1.150, 0.850, 1] } : { opacity: [0.2, 1] };
  return (
    <span
      className={cx('relative inline-flex items-center gap-1 align-middle text-sm', state === 'on-their-device' ? 'text-cove' : 'text-ink-3')}
      onPointerDown={hold} onPointerUp={letGo} onPointerLeave={letGo} onContextMenu={(e) => e.preventDefault()}
      data-delivery={state}
    >
      <motion.span
        key={state} role={label ? undefined : 'img'} aria-label={label ? undefined : words} className="inline-flex origin-bottom"
        animate={moves}
        transition={state === 'sending' && !still ? { duration: 1.6, repeat: Infinity, ease: 'easeInOut' } : { duration: state === 'on-raft' ? 0.3 : 0.15 }}
      >
        <StampArt state={state} size={size === 'md' ? 18 : 14} />
      </motion.span>
      {label && <span>{words}</span>}
      {told && !label && (
        <span role="status" className="absolute right-0 bottom-full z-10 mb-1 w-max max-w-52 rounded-xl bg-ink px-2.5 py-1 text-sm text-bg shadow-pop">
          {words}
        </span>
      )}
    </span>
  );
}
