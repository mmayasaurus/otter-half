// The half-wheel (spec 3.4): my partner in the hub, four calls in an arc. Works on any screen.
import { AnimatePresence, motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { Avatar, Sheet } from '@/core/ui';
import { t, TOUCH_ORDER } from '../logic';
import { useFloats, useGlow } from '../model/useFloat';
import { port } from '../port';
import type { TouchId } from '../types';
import { useTouchStatus } from './sendTouch';
import { BottleGlyph } from './TouchGlyph';
import { TouchButton } from './TouchRow';
import { useTouchCaption } from './useCaption';

/** Petal centres, relative to the hub, in px. */
const PETAL: Record<TouchId, readonly [number, number]> = { chirp: [-122, -44], coo: [-50, -162], chuckle: [50, -162], whistle: [122, -44] };

export function TouchWheel({ open, onClose }: { open: boolean; onClose(): void }) {
  const p = port();
  const still = useReducedMotion();
  const partner = p.usePartner();
  const { theirs } = useFloats();
  const here = useGlow(theirs);
  const ashore = p.useAshore(partner?.id);
  const status = useTouchStatus();
  const caption = useTouchCaption();
  if (!partner) return null;
  const names = { partner: partner.name };
  const line = ashore.ashore
    ? ashore.until ? t('wheel.ashoreUntil', { ...names, date: p.softDate(ashore.until) }) : t('wheel.ashore', names)
    : here ? t('wheel.here', names) : null;
  const mark = status.phase === 'landed' || status.phase === 'bottled' || status.phase === 'queued' ? status.phase : null;
  return (
    <Sheet open={open} onClose={onClose} title={t('wheel.title')} description={line ?? undefined}>
      <div className="relative mx-auto h-[17.5rem] w-full max-w-[21rem]">
        {TOUCH_ORDER.map((touch, i) => {
          const [x, y] = PETAL[touch];
          return (
            <motion.div
              key={touch}
              initial={still ? { opacity: 0 } : { opacity: 0, scale: 0.6, x: -x * 0.5, y: -y * 0.5 }}
              animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
              transition={still ? { duration: 0.2 } : { type: 'spring', stiffness: 320, damping: 20, delay: i * 0.035 }}
              className="absolute flex w-24 flex-col items-center text-center"
              style={{ left: `calc(50% + ${x}px - 3rem)`, bottom: 56 - y - 36 - 42 }}
            >
              <TouchButton touch={touch} size={72} />
              <span aria-hidden="true" className="mt-1 font-extrabold leading-tight text-ink">{t(`touch.${touch}.name`)}</span>
              <span aria-hidden="true" className="text-[0.82rem] leading-tight text-ink-2">{t(`touch.${touch}.says`)}</span>
            </motion.div>
          );
        })}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2">
          <Avatar member={partner} size={76} decorative />
          <AnimatePresence>
            {mark && (
              <motion.span
                key={status.id}
                initial={still ? { opacity: 0 } : { scale: 1.3, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="absolute -bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-control border-2 border-current bg-surface px-2 py-0.5 text-[0.8rem] font-extrabold text-accent"
              >
                {mark !== 'landed' && <BottleGlyph size={14} letter={false} />}
                {t(mark === 'landed' ? 'stamp.landed' : 'stamp.bottled')}
              </motion.span>
            )}
          </AnimatePresence>
        </div>
      </div>
      <p aria-live="polite" className="min-h-12 px-2 pt-2 text-center font-bold text-ink-2">{caption}</p>
    </Sheet>
  );
}
