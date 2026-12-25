import type { ReactElement } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';

const RAYS = [0, 1, 2, 3, 4, 5].map((i) => (i / 6) * Math.PI * 2 - Math.PI / 2);

/** Six little hearts at the point of a double-tap, gone after 600 ms. */
export function HeartBurst({ x, y }: { x: number; y: number }): ReactElement | null {
  if (useReducedMotion()) return null;
  return (
    <span aria-hidden="true" className="pointer-events-none absolute z-20 text-accent" style={{ left: x, top: y }}>
      {RAYS.map((a, i) => (
        <motion.svg
          key={i} viewBox="-8 -8 16 14" width={16} height={14} className="absolute -left-2 -top-2 fill-current"
          initial={{ x: 0, y: 0, scale: 0.3, opacity: 1 }}
          animate={{ x: Math.cos(a) * 34, y: Math.sin(a) * 34 - 10, scale: [0.3, 1.2, 0.8], opacity: [1, 1, 0] }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
        >
          <path d="M0 5C-7 0-6-7-1.8-6.500Q0-6 0-3.500Q0-6 1.8-6.500C6-7 7 0 0 5z" />
        </motion.svg>
      ))}
    </span>
  );
}
