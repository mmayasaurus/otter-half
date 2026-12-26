// The little movements this game repeats (spec 8). Reduced motion turns every one of them into a cross-fade.
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, JSX, ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { SealedBubble } from '@/kits/party-stage-kit';

/** Comes in from just below, optionally a beat later than its neighbour. */
export function Rise(p: { children: ReactNode; order?: number; delay?: number; className?: string }): JSX.Element {
  const reduced = useReducedMotion();
  return (
    <motion.div className={p.className} initial={reduced ? { opacity: 0 } : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.26, delay: (p.delay ?? 0) + (reduced ? 0 : (p.order ?? 0) * 0.06), ease: 'easeOut' }}>
      {p.children}
    </motion.div>
  );
}

/** A card that turns over to show who is behind it. */
export function Turn(p: { children: ReactNode; order: number; delay?: number }): JSX.Element {
  const reduced = useReducedMotion();
  return (
    <motion.div style={{ transformPerspective: 700 }} initial={reduced ? { opacity: 0 } : { opacity: 0, rotateX: -88 }} animate={{ opacity: 1, rotateX: 0 }}
      transition={{ duration: reduced ? 0.15 : 0.36, delay: (p.delay ?? 0) + (reduced ? 0 : p.order * 0.09), ease: 'easeOut' }}>
      {p.children}
    </motion.div>
  );
}

/** Options drop in one by one, like fish on a line. Works on any group of radios without owning it. */
export function useDropIn<T extends HTMLElement>(key: string): React.RefObject<T | null> {
  const ref = useRef<T>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const items = ref.current ? [...ref.current.querySelectorAll<HTMLElement>('[role="radio"]')] : [];
    const running = items.flatMap((el, i) => (typeof el.animate !== 'function' ? [] : [el.animate(
      reduced ? [{ opacity: 0 }, { opacity: 1 }]
        : [{ opacity: 0, transform: 'translateY(-26px) rotate(-1.6deg)' }, { opacity: 1, transform: 'translateY(4px) rotate(0.8deg)', offset: 0.7 }, { opacity: 1, transform: 'none' }],
      { duration: reduced ? 150 : 380, delay: reduced ? 0 : i * 60, easing: 'ease-out', fill: 'backwards' },
    )]));
    return () => running.forEach((a) => a.finish());
  }, [key, reduced]);
  return ref;
}

/** The words I sealed, curling into a bubble that floats up to the otters. A new `n` for every seal; 0 = nothing yet. */
export function Lift(p: { n: number; words?: string }): JSX.Element | null {
  const reduced = useReducedMotion();
  if (reduced || p.n === 0) return null;
  const path: CSSProperties = { marginLeft: '-2.25rem' };
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      <AnimatePresence>
        <motion.div key={p.n} className="absolute left-1/2 top-[45%]" style={path}
          initial={{ opacity: 0, scale: 0.5, y: 60, x: 0 }}
          animate={{ opacity: [0, 1, 1, 0], scale: [0.5, 1.1, 0.8, 0.35], y: [60, -10, -200, -380], x: [0, -14, 40, 110] }}
          transition={{ duration: 1, times: [0, 0.25, 0.7, 1], ease: 'easeInOut' }}>
          <SealedBubble state="mine" size="md" label="" />
          {p.words ? (
            <motion.span className="absolute left-1/2 top-1/2 max-w-[12rem] -translate-x-1/2 -translate-y-1/2 truncate rounded-pill bg-surface px-3 py-1 text-sm font-bold text-ink shadow-card"
              initial={{ scale: 1, opacity: 1, rotate: 0 }} animate={{ scale: 0.1, opacity: 0, rotate: 200 }} transition={{ duration: 0.4, ease: 'easeIn' }}>
              {p.words}
            </motion.span>
          ) : null}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

const LETTER_MS = 38;

/** The answer appears letter by letter. Screen readers and reduced motion get it whole. */
export function Typed(p: { text: string; wait?: number }): JSX.Element {
  const reduced = useReducedMotion();
  const chars = Array.from(p.text);
  const [n, setN] = useState(reduced ? chars.length : 0);
  useEffect(() => {
    if (n >= chars.length) return undefined;
    const id = setTimeout(() => setN((k) => k + 1), n === 0 ? p.wait ?? 250 : LETTER_MS);
    return () => clearTimeout(id);
  }, [n, chars.length, p.wait]);
  return (
    <>
      <span className="sr-only">{p.text}</span>
      <span aria-hidden="true">{chars.slice(0, n).join('')}<span className="opacity-0">{chars.slice(n).join('')}</span></span>
    </>
  );
}

/** Counts up to `to`, once, when `run` is true. */
export function useCountUp(to: number, run: boolean, stepMs = 90): number {
  const reduced = useReducedMotion();
  const [n, setN] = useState(run && !reduced ? 0 : to);
  useEffect(() => {
    if (n >= to) return undefined;
    const id = setTimeout(() => setN((k) => k + 1), stepMs);
    return () => clearTimeout(id);
  }, [n, to, stepMs]);
  return Math.min(n, to);
}
