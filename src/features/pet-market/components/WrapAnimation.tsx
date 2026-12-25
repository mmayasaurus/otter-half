// The parcel folding itself, tying its ribbon and setting off (spec 8). About 1.4 seconds; a tap skips it.
import { motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { sfx, useReducedMotion } from '@/core/fx';
import { OtterAvatar, playOtterCall } from '@/kits/pet-otter-kit';
import { ItemArt } from '@/kits/pet-goods-kit';
import type { ItemId } from '@/kits/pet-goods-kit';
import { COPY } from '../content/copy';

export interface WrapAnimationProps { itemId: ItemId; variant?: string; wrap: ItemId; partnerId: string; quiet: boolean; onDone(): void }

export function WrapAnimation({ itemId, variant, wrap, partnerId, quiet, onDone }: WrapAnimationProps): ReactNode {
  const reduced = useReducedMotion();
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const total = reduced ? 300 : 1400;
    const off = setTimeout(() => sfx.play('whoosh'), reduced ? 0 : 950);
    const coo = setTimeout(() => { if (!quiet) playOtterCall('coo', { volume: 0.6 }); }, reduced ? 0 : 500);
    const end = setTimeout(() => done.current(), total);
    return () => { clearTimeout(off); clearTimeout(coo); clearTimeout(end); };
  }, [reduced, quiet]);

  const parcel = <ItemArt itemId={wrap} size={150} decorative />;
  return (
    <button type="button" aria-label={COPY.gift.skip} onClick={onDone} data-testid="wrapping"
      className="relative flex min-h-[70dvh] w-full flex-col items-center justify-center overflow-hidden">
      <span className="absolute top-2"><OtterAvatar memberId={partnerId} size={56} face="curious" /></span>
      {reduced ? <span className="tm-fade">{parcel}</span> : (
        <motion.span className="relative flex size-40 items-center justify-center" initial={{ y: 0, rotate: 0, scale: 1, opacity: 1 }}
          animate={{ y: [0, 0, 14, -260], rotate: [0, 0, -9, 12], scale: [1, 1, 1.04, 0.35], opacity: [1, 1, 1, 0] }}
          transition={{ duration: 1.4, times: [0, 0.62, 0.72, 1], ease: 'easeInOut' }}>
          <motion.span className="absolute" initial={{ scale: 1 }} animate={{ scale: 0.35 }} transition={{ duration: 0.45, ease: 'easeIn' }}>
            <ItemArt itemId={itemId} size={120} decorative {...(variant ? { variant } : {})} />
          </motion.span>
          <motion.span className="absolute" initial={{ scaleX: 0, scaleY: 0.3, rotate: -24 }}
            animate={{ scaleX: [0, 0.55, 0.85, 1], scaleY: [0.3, 0.55, 1.08, 1], rotate: [-24, 14, -5, 0] }}
            transition={{ duration: 0.6, times: [0, 0.35, 0.75, 1], delay: 0.12 }}>{parcel}</motion.span>
          <svg viewBox="0 0 160 160" className="absolute size-40 text-accent" aria-hidden="true">
            <motion.path d="M20 92C46 70 62 108 80 84S118 62 142 88M80 84c-18-30-40-14-24 0 8 7 18 4 24 0 6 4 16 7 24 0 16-14-6-30-24 0" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 1 }} animate={{ pathLength: 1, opacity: [1, 1, 0] }} transition={{ duration: 0.5, delay: 0.42, opacity: { duration: 0.3, delay: 0.85 } }} />
          </svg>
        </motion.span>
      )}
    </button>
  );
}
