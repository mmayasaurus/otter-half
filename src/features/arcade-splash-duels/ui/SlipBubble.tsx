// A kind word in a bubble after a slip, plus the otter's worried look.
import { useCallback, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { haptics, sfx } from '@/core/fx';
import { useShellOtter } from '@/kits/arcade-kit';

export function useSlipBubble(calm: boolean): { say: (lines: readonly string[], n: number) => void; layer: ReactNode } {
  const [line, setLine] = useState<{ key: number; text: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const otter = useShellOtter();
  const say = useCallback((lines: readonly string[], n: number) => {
    clearTimeout(timer.current);
    setLine({ key: n, text: lines[n % lines.length]! });
    timer.current = setTimeout(() => setLine(null), 900);
    otter.ouch();
    haptics.error();
    sfx.play('fail', { volume: 0.6 });
  }, [otter]);
  const layer = (
    <AnimatePresence>
      {line && (
        <motion.p
          key={line.key} className="pointer-events-none absolute left-1/2 top-3 z-20 -translate-x-1/2 whitespace-nowrap rounded-pill bg-surface px-4 py-1.5 text-sm font-extrabold text-warn shadow-pop"
          initial={calm ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.8 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}
        >
          {line.text}
        </motion.p>
      )}
    </AnimatePresence>
  );
  return { say, layer };
}
