// "3 · 2 · 1 · Go!" — the full-screen countdown both phones show at the same moment, read off the server clock.
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useSyncedCountdown } from './clock';
import type { LiveSession } from './useLiveSession';

export interface CountdownOverlayProps {
  /** Any live session. The overlay shows itself during the countdown and for the "Go!" flash, then disappears. */
  session: Pick<LiveSession<any, any, any>, 'phase' | 'startAt' | 'countdownMs' | 'paused'>;
  /** Small line above the number. Default 'Get ready'. */
  caption?: string;
  /** Default 'Go!'. */
  goLabel?: string;
  /** Tick on every number and a whoosh on "Go!" (they respect the device's sound setting). Default true. */
  sound?: boolean;
}

export function CountdownOverlay({ session, caption = 'Get ready', goLabel = 'Go!', sound = true }: CountdownOverlayProps) {
  const reduced = useReducedMotion();
  const running = (session.phase === 'countdown' || session.phase === 'playing') && !session.paused;
  const count = useSyncedCountdown(running ? session.startAt : null, { totalMs: session.countdownMs, goLabel });
  const label = count?.label ?? '';
  const go = count?.go ?? false;

  // One cue per label. The first render never plays "Go!": someone rejoining mid-round did not see a countdown.
  const cued = useRef<string | null>(null);
  useEffect(() => {
    if (!label) {
      cued.current = null;
      return;
    }
    if (cued.current === label) return;
    const sawCountdown = cued.current !== null;
    cued.current = label;
    if (go && !sawCountdown) return;
    if (sound) sfx.play(go ? 'whoosh' : 'tick');
    if (go) haptics.medium();
    else haptics.light();
  }, [label, go, sound]);

  if (typeof document === 'undefined' || !label) return null;
  return createPortal(
    <div
      className="pointer-events-none fixed inset-0 z-[55] flex flex-col items-center justify-center gap-2"
      data-testid="live-countdown"
    >
      {/* The scrim lifts with "Go!" so the board is already in view when play begins. */}
      <div
        className="absolute inset-0 bg-scrim transition-opacity duration-300"
        style={{ opacity: go ? 0 : 1, pointerEvents: go ? 'none' : 'auto' }}
      />
      <p className="relative rounded-pill bg-surface px-4 py-1.5 font-body text-sm font-extrabold text-ink-2 shadow-card" aria-hidden="true">
        {caption}
      </p>
      <div className="relative grid h-44 w-44 place-items-center rounded-full border-4 border-shell bg-surface shadow-pop" aria-hidden="true">
        <AnimatePresence initial={false}>
          <motion.span
            key={label}
            className="absolute font-display text-8xl font-bold text-ink"
            style={go ? { fontSize: '3.5rem' } : undefined}
            initial={reduced ? { opacity: 0 } : { scale: 1.7, opacity: 0 }}
            animate={reduced ? { opacity: 1 } : { scale: 1, opacity: 1 }}
            exit={reduced ? { opacity: 0 } : { scale: 0.5, opacity: 0 }}
            transition={{ duration: reduced ? 0.1 : 0.24, ease: [0.22, 1, 0.36, 1] }}
          >
            {label}
          </motion.span>
        </AnimatePresence>
      </div>
      <span className="sr-only" role="status">
        {go ? goLabel : `${caption}: ${label}`}
      </span>
    </div>,
    document.body,
  );
}
