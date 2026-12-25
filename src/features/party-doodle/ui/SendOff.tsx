// The page folds into a paper boat and drifts off (spec 8). Reduced motion: a short fade.
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';

export const SEND_OFF_MS = 850;

export function SendOff({ away }: { away: boolean }) {
  const still = useReducedMotion();
  return (
    <div className="flex min-h-[50dvh] flex-col items-center justify-center gap-6 overflow-hidden" role="status">
      <motion.svg
        viewBox="0 0 120 90" className="w-40 text-tone" aria-hidden="true"
        initial={{ opacity: 0, scale: still ? 1 : 0.6 }}
        animate={away
          ? (still ? { opacity: 0 } : { opacity: [1, 1, 0], y: [0, -40, -360], x: [0, 14, 50], rotate: [0, -5, 6], scale: [1, 1, 0.55] })
          : { opacity: 1, scale: 1, y: still ? 0 : [0, -5, 0] }}
        transition={away ? { duration: SEND_OFF_MS / 1000, ease: 'easeIn' } : { duration: 1.4, repeat: still ? 0 : Infinity, ease: 'easeInOut', opacity: { duration: 0.2 } }}
      >
        <path d="M60 6 92 52H28Z" className="fill-surface stroke-current" strokeWidth="3" strokeLinejoin="round" />
        <path d="M60 6V52" className="stroke-current" strokeWidth="2.5" />
        <path d="M8 46 28 52H92L112 46 92 78H28Z" className="fill-tone-soft stroke-current" strokeWidth="3" strokeLinejoin="round" />
        <path d="M4 84q10-7 20 0t20 0 20 0 20 0 20 0 12-3" fill="none" className="stroke-current" strokeWidth="3" strokeLinecap="round" opacity="0.6" />
      </motion.svg>
      <p className="font-display text-xl text-ink">{away ? 'Off it goes.' : 'Folding the boat.'}</p>
    </div>
  );
}
