import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { HOME } from '../config';
import { seaState, t } from '../logic';
import { useHeld } from '../model/useFloat';
import { port } from '../port';

/** What the chip says now, or null (spec 4.13). */
export function useSeaLine(): string | null {
  const { online, pending } = port().useConnection();
  const gone = useHeld(!online, HOME.AT_SEA_AFTER_MS); // the first moments of a cold start are no news
  const slow = useHeld(online && pending > 0, HOME.SLOW_SEND_MS);
  const [wasLost, setWasLost] = useState(false);
  const [caught, setCaught] = useState(false);
  const base = seaState({ online, pending, lost: gone || wasLost, wasLost, slow, justCaughtUp: false });
  const settled = online && pending === 0;
  const spoke = useRef(false);
  useEffect(() => {
    if (gone) setWasLost(true);
  }, [gone]);
  useEffect(() => {
    if (base !== null) spoke.current = true;
  }, [base]);
  useEffect(() => {
    if (!settled) return undefined;
    setWasLost(false);
    if (!spoke.current) return undefined;
    spoke.current = false;
    setCaught(true);
    const timer = setTimeout(() => setCaught(false), 2000);
    return () => {
      clearTimeout(timer);
      setCaught(false);
    };
  }, [settled]);
  const state = base ?? (caught && settled ? 'caught' : null);
  return state === null ? null : t(`sea.${state}`, { n: pending });
}

/** Lies on the sky of the scene, so that nothing below moves when the signal comes and goes. */
export function AtSeaChip() {
  const line = useSeaLine();
  const still = useReducedMotion();
  return (
    <AnimatePresence>
      {line !== null && (
        <motion.p
          key="sea"
          data-testid="at-sea"
          initial={still ? { opacity: 0 } : { opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="pointer-events-none absolute left-2.5 top-2.5 z-40 flex max-w-[calc(100%-1.25rem)] items-center gap-2 rounded-[1.1rem] bg-surface px-3 py-1.5 text-[0.88rem] font-bold leading-snug text-ink shadow-card"
        >
          <svg viewBox="0 0 20 12" width={18} height={11} aria-hidden="true" className="shrink-0 text-cove">
            <path d="M1 4q2.25-3 4.5 0t4.5 0 4.5 0 4.5 0M1 9q2.25-3 4.5 0t4.5 0 4.5 0 4.5 0" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
          </svg>
          {line}
        </motion.p>
      )}
    </AnimatePresence>
  );
}
