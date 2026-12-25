// My answer turning into a bubble and drifting up towards the otters (spec 8). Decoration only.
import { AnimatePresence, motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { SealedBubble } from '@/kits/party-stage-kit';

/** Give it a new `n` for every seal; 0 = nothing yet. */
export function Lift({ n }: { n: number }) {
  const reduced = useReducedMotion();
  if (reduced || n === 0) return null;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      <AnimatePresence>
        <motion.div key={n} className="absolute left-1/2 top-[55%] -ml-9"
          initial={{ opacity: 0, scale: 0.4, y: 40, x: 0 }}
          animate={{ opacity: [0, 1, 1, 0], scale: [0.4, 1, 0.8, 0.35], y: [40, -20, -220, -420], x: [0, -14, 40, 110] }}
          transition={{ duration: 0.95, times: [0, 0.25, 0.7, 1], ease: 'easeInOut' }}>
          <SealedBubble state="mine" size="md" label="" />
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
