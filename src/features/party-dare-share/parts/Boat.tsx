import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';

/** A small paper boat that carries the card away to the right. Decoration only. */
export function Boat() {
  const still = useReducedMotion();
  const [gone, setGone] = useState(still);
  useEffect(() => {
    if (gone) return;
    const timer = setTimeout(() => setGone(true), 1500);
    return () => clearTimeout(timer);
  }, [gone]);
  if (gone) return null;
  return (
    <motion.span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-24 z-10 text-primary"
      initial={{ x: '-50%', y: 26, scale: 1.7, opacity: 0, rotate: -5 }}
      animate={{ x: ['-50%', '10%', '320%'], y: [0, -10, -4], scale: [1.7, 1.15, 0.8], opacity: [1, 1, 0], rotate: [-5, 5, -2] }}
      transition={{ duration: 1.3, times: [0, 0.35, 1], ease: 'easeInOut' }}>
      <svg width="72" height="58" viewBox="0 0 72 58" fill="none">
        <path d="M36 5 58 32H36V5Z" fill="currentColor" opacity=".55" />
        <path d="M36 5 15 32h21V5Z" fill="currentColor" opacity=".8" />
        <path d="M4 33h64L56 50H16L4 33Z" fill="currentColor" />
        <path d="M2 55c6-5 11-5 17 0 6-5 11-5 17 0 6-5 11-5 17 0 6-5 11-5 17 0" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" opacity=".45" />
      </svg>
    </motion.span>
  );
}
