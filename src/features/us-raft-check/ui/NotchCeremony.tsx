// A finished check carves one more notch: three shavings fall, the cut appears, and the view eases back to show
// the whole paddle (900 ms). Shown once, above the page; silent when there was something tender on it.
import { useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { motion } from 'motion/react';
import { FreshNotch, Paddle, notchAt, paddleLabel } from '../art/Paddle';
import { NOTCHES_DRAWN } from '../logic/state';
import '../raft.css';
import { useFeel } from './Calm';

export function NotchCeremony({ notches, silent = false }: { notches: readonly string[]; silent?: boolean }): ReactElement {
  const feel = useFeel();
  const [run] = useState(() => ({ feel, silent })); // decided when it starts, so a re-render never replays it
  useEffect(() => {
    if (run.silent) return;
    const timers = [0, 170, 340].map((ms) => setTimeout(() => run.feel.play('tick', 0.7), ms));
    timers.push(setTimeout(() => { run.feel.play('pearl', 0.5); run.feel.touch('light'); }, 560));
    return () => timers.forEach(clearTimeout);
  }, [run]);
  const x = notchAt(Math.min(notches.length, NOTCHES_DRAWN) - 1);
  const { still } = feel;
  return (
    <div className="rc-art overflow-hidden rounded-card bg-shell-soft px-4 pt-6 pb-4 text-center">
      <motion.div className="relative" style={{ transformOrigin: `${x * 100}% 50%` }} initial={still ? false : { scale: 2.6 }} animate={{ scale: 1 }} transition={{ delay: 0.45, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}>
        <Paddle notches={notches} fresh className="block w-full" />
        <motion.div className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: still ? 0 : 0.34, duration: still ? 0.4 : 0.16 }}><FreshNotch notches={notches} className="block w-full" /></motion.div>
        {!still && [-1, 0, 1].map((k) => (
          <motion.span key={k} aria-hidden="true" className="absolute top-1/2 h-1 w-2 rounded-pill" style={{ left: `${x * 100}%`, background: 'var(--rc-wood-lit)' }}
            initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0], x: k * 12, y: [0, -6, 34], rotate: 120 * (k || 2) }} transition={{ delay: 0.1 + (k + 1) * 0.15, duration: 0.5, ease: 'easeIn' }} />
        ))}
      </motion.div>
      <p role="status" className="mt-3 font-display text-lg text-ink">{notches.length === 1 ? 'Your first notch on the paddle.' : 'One more notch. '}{notches.length > 1 && <span className="font-body text-base text-ink-2">{paddleLabel(notches.length)}</span>}</p>
    </div>
  );
}
