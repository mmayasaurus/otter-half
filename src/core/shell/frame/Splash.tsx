// The first frame: the app icon bobbing on the water while the session is read from this phone.
import { motion } from 'motion/react';

export function Splash() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 bg-bg pt-safe pb-safe" role="status" aria-label="Opening Otter Half">
      <motion.img
        src="/favicon.svg"
        alt=""
        width={112}
        height={112}
        className="rounded-[2rem] shadow-pop"
        initial={{ scale: 0.86, opacity: 0, rotate: -4 }}
        animate={{ scale: 1, opacity: 1, rotate: [0, -2.5, 0, 2.5, 0], y: [0, -5, 0, 4, 0] }}
        transition={{
          scale: { type: 'spring', stiffness: 260, damping: 16 },
          opacity: { duration: 0.25 },
          rotate: { duration: 4.5, repeat: Infinity, ease: 'easeInOut' },
          y: { duration: 4.5, repeat: Infinity, ease: 'easeInOut' },
        }}
      />
      <p className="font-display text-[1.7rem] font-semibold tracking-tight text-ink">Otter Half</p>
    </div>
  );
}
