// The undo snackbar, in the thumb zone just above the footer. Several quick ticks share one line and one Undo.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { UNDO_MS } from '../constants';

interface Snack { kind: string; undos: (() => void)[]; text: string }
export interface Snacks {
  snack: Snack | null;
  /** `text(n)` words the line for everything of this kind since the bar appeared */
  push(kind: string, text: (n: number) => string, undo: () => void): void;
  /** forget one undo (the row was un-ticked by hand) */
  drop(kind: string, undo: () => void, text: (n: number) => string): void;
  undo(): void;
}

export function useSnacks(): Snacks {
  const [snack, setSnack] = useState<Snack | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const arm = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setSnack(null), UNDO_MS);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  const push = useCallback<Snacks['push']>((kind, text, undo) => {
    setSnack((s) => {
      const undos = s?.kind === kind ? [...s.undos, undo] : [undo];
      return { kind, undos, text: text(undos.length) };
    });
    arm();
  }, [arm]);
  const drop = useCallback<Snacks['drop']>((kind, undo, text) => {
    setSnack((s) => {
      if (s?.kind !== kind) return s;
      const undos = s.undos.filter((u) => u !== undo);
      return undos.length ? { kind, undos, text: text(undos.length) } : null;
    });
  }, []);
  const undo = useCallback(() => {
    clearTimeout(timer.current);
    snack?.undos.forEach((u) => u());
    setSnack(null);
  }, [snack]);
  return { snack, push, drop, undo };
}

export function Snackbar({ snacks }: { snacks: Snacks }) {
  const reduced = useReducedMotion();
  const { snack, undo } = snacks;
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-full z-10 flex justify-center px-4 pb-3">
      <AnimatePresence>
        {snack && (
          <motion.div
            key="snack"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            className="pointer-events-auto flex max-w-full items-center gap-1 rounded-pill bg-ink py-1 pr-1 pl-5 text-bg shadow-pop"
          >
            <span className="min-w-0 truncate py-2 text-sm font-bold">{snack.text}</span>
            <button type="button" className="min-h-11 shrink-0 rounded-pill px-4 text-sm font-extrabold underline underline-offset-4 active:scale-95" onClick={undo}>
              Undo
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
