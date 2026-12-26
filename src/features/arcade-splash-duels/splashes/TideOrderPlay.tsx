// Tide Order: glassy numbered bubbles, up to twelve on the flood and back down on the ebb.
import { useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { haptics, sfx } from '@/core/fx';
import { cx } from '@/core/ui';
import { playChainPop } from '@/kits/arcade-board-kit';
import { useShellOtter } from '@/kits/arcade-kit';
import { FIELD, PER_BOARD, POP, RADIUS, dueLabel, hitBubble, isPopped } from '../logic/splashes/tideOrder';
import type { TideOrderPrompt, TideOrderState } from '../logic/splashes/tideOrder';
import type { SplashPlayProps } from '../logic/types';
import { Pool } from '../ui/art';
import { useChange, useFit, useOneFinger } from '../ui/hooks';

export function TideOrderPlay({ prompt, state, ease, record, calm }: SplashPlayProps<TideOrderPrompt, TideOrderState>) {
  const otter = useShellOtter();
  const field = useRef<HTMLDivElement>(null);
  const fit = useFit(FIELD.w / FIELD.h);
  const bubbles = prompt.boards[state.board];
  const due = dueLabel(state);

  useChange(state.total, () => playChainPop(state.popped));
  useChange(state.board, () => {
    sfx.play('splash', { volume: 0.6 });
    otter.cheer();
  });
  useChange(state.slips, () => {
    otter.ouch();
    haptics.error();
    sfx.play('fail', { volume: 0.6 });
  });
  const finger = useOneFinger((event) => {
    const box = field.current!.getBoundingClientRect();
    const hit = hitBubble(bubbles, ((event.clientX - box.left) / box.width) * FIELD.w, ((event.clientY - box.top) / box.height) * FIELD.h);
    if (hit) record(POP, hit.label, undefined, event.timeStamp);
  });
  const [from, to] = state.board === 0 ? [1, PER_BOARD] : [PER_BOARD, 1];
  const size = (fit.width * RADIUS * 2) / FIELD.w;
  return (
    <div className="flex h-full flex-col gap-2 p-3">
      <p className="mx-auto flex flex-none items-center gap-2 rounded-pill bg-play px-4 py-1 font-display text-lg text-play-ink nums" data-testid="sd-order" data-board={state.board} data-due={due}>
        {from}<ArrowRight size={18} aria-label="to" />{to}
      </p>
      <div ref={fit.ref} className="flex min-h-0 flex-1 items-center justify-center">
        <Pool className="flex-none touch-none border-0" style={{ width: fit.width, height: fit.height }}>
          <div ref={field} className="absolute inset-0 touch-none" data-testid="sd-field" {...finger}>
            <AnimatePresence initial={false}>
              {bubbles.filter((b) => !isPopped(state, b.label)).map((b) => (
                <motion.span
                  key={`${state.board}-${b.label}`} data-label={b.label}
                  className="pointer-events-none absolute" style={{ left: `${b.x / (FIELD.w / 100)}%`, top: `${b.y / (FIELD.h / 100)}%`, width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2 }}
                  initial={calm ? { opacity: 0 } : { scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1, x: state.wrong === b.label && !calm ? [0, -6, 6, -4, 0] : 0 }}
                  exit={calm ? { opacity: 0 } : { scale: 1.5, opacity: 0 }} transition={{ duration: 0.14 }}
                >
                  <motion.span
                    className={cx(
                      'relative flex size-full items-center justify-center rounded-pill border-2 bg-surface/85 font-display text-ink shadow-card nums',
                      state.wrong === b.label ? 'border-warn text-warn' : 'border-cove',
                      ease.hints && due === b.label && 'ring-4 ring-shell',
                    )}
                    style={{ fontSize: size * 0.44 }}
                    animate={calm ? undefined : { y: [0, b.label % 2 ? 3 : -3, 0] }} transition={{ duration: 2.4 + (b.label % 3) * 0.5, repeat: Infinity, ease: 'easeInOut' }}
                  >
                    <span className="absolute left-[18%] top-[14%] h-[18%] w-[26%] -rotate-30 rounded-pill bg-cove-soft" />
                    <span className="relative">{b.label}</span>
                  </motion.span>
                </motion.span>
              ))}
            </AnimatePresence>
            {!calm && state.board === 0 && state.popped === PER_BOARD && (
              <motion.div className="absolute inset-0 bg-cove" initial={{ x: '-110%' }} animate={{ x: '110%' }} transition={{ duration: 0.55, ease: 'easeInOut' }} />
            )}
          </div>
        </Pool>
      </div>
    </div>
  );
}
