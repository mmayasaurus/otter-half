// The sealed answer floats off (spec 8): a bubble swells where the tiles were, wobbles, and rises out of the screen.
// Decoration only: hidden from screen readers and absent with reduced motion.
import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { SealedBubble } from '@/kits/party-stage-kit';

const RISE_S = 0.9;
const FRESH_MS = 500;

/** `at` is when the last seal happened (`performance.now()`, 0 = none yet). A card that is only being looked at again stays calm. */
export function Lift({ at }: { at: number }) {
  const reduced = useReducedMotion();
  const [gone, setGone] = useState(() => (performance.now() - at < FRESH_MS ? 0 : at));
  const up = at > gone && !reduced;
  useEffect(() => {
    if (!up) return undefined;
    const id = setTimeout(() => setGone(at), RISE_S * 1000);
    return () => clearTimeout(id);
  }, [up, at]);
  if (!up) return null;
  const side = Math.round(at) % 2 === 0 ? -1 : 1;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 flex items-end justify-center overflow-hidden">
      <motion.div key={at} className="mb-[30%]" initial={{ scale: 0.3, opacity: 0 }}
        animate={{ scale: [0.3, 1.08, 0.95, 0.5], opacity: [0, 1, 0.95, 0], y: [0, -24, -170, -430], x: [0, side * 10, side * -16, side * 34] }}
        transition={{ duration: RISE_S, times: [0, 0.22, 0.6, 1], ease: 'easeInOut' }}>
        <SealedBubble state="mine" size="md" label="" />
      </motion.div>
    </div>
  );
}
