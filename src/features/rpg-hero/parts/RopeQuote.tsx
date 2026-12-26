import type { JSX } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';

/** A small loop of rope that nods when Fray follows an order. */
export function RopeGlyph(): JSX.Element {
  const reduced = useReducedMotion();
  return (
    <motion.svg
      aria-hidden viewBox="0 0 24 24" className="size-4.5 flex-none origin-bottom text-accent" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"
      initial={false} whileInView={reduced ? {} : { rotate: [0, 16, -8, 0] }} viewport={{ once: true }} transition={{ duration: 0.6, delay: 0.15 }}
    >
      <path d="M3 17c4 1 7-1 9-5s1-7-1-7-3 3-1 7 6 6 11 5" />
    </motion.svg>
  );
}
