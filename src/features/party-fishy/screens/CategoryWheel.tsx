// A reel of categories that slows down on the one that was dealt (spec 4.7, 8). The dealing is done: this is theatre.
import { useEffect, useRef, useState } from 'react';
import type { JSX } from 'react';
import { motion } from 'motion/react';
import { RotateCw } from 'lucide-react';
import { rng } from '@/core/gamekit';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { Button, Card } from '@/core/ui';
import { WHEEL_MS } from '../config';
import type { DraftCat } from '../logic/types';

const ROW_REM = 3.25;
const REEL = 8;

export function CategoryWheel(p: {
  seed: string; cat: DraftCat; titles: readonly string[]; spinsLeft: number;
  /** Turn before showing: a fresh tale, or "Spin again". A reload shows the result at once. */
  spin: boolean; onSpinAgain: () => void; onLanded: () => void;
}): JSX.Element {
  const reduced = useReducedMotion();
  const { cat, spin, onLanded } = p;
  const [turning, setTurning] = useState(spin && !reduced);
  const done = useRef(!turning);
  const reel = useRef<string[]>([]);
  if (reel.current.length === 0) reel.current = [...rng(`${p.seed}:${cat.id}`).shuffle(p.titles.filter((t) => t !== cat.text)).slice(0, REEL - 1), cat.text];

  useEffect(() => {
    if (!turning) return undefined;
    const ticks = reel.current.length - 1;
    // Ticks come slower and slower, in step with the easing of the reel.
    const timers = Array.from({ length: ticks }, (_, i) => setTimeout(() => sfx.play('tick', { volume: 0.5 }), WHEEL_MS * (1 - (1 - (i + 0.5) / ticks) ** 0.4)));
    const end = setTimeout(() => {
      setTurning(false);
      done.current = true;
      sfx.play('pop');
      haptics.light();
      onLanded();
    }, WHEEL_MS);
    return () => { timers.forEach(clearTimeout); clearTimeout(end); };
  }, [turning, onLanded]);

  return (
    <Card padded="lg" className="overflow-hidden text-center" data-testid="wheel" data-turning={turning}>
      <p className="mb-2 text-[0.75rem] font-extrabold uppercase tracking-[0.09em] text-ink-3">Tell a tale about</p>
      <p role="status" className="sr-only">{turning ? '' : `Category: ${cat.text}`}</p>
      {turning ? (
        <div aria-hidden="true" className="relative overflow-hidden rounded-[1rem] bg-surface-2" style={{ height: `${ROW_REM}rem` }}>
          <motion.div initial={{ y: 0 }} animate={{ y: `-${(reel.current.length - 1) * ROW_REM}rem` }} transition={{ duration: WHEEL_MS / 1000, ease: [0.12, 0.7, 0.25, 1] }}>
            {reel.current.map((t) => <p key={t} className="flex items-center justify-center px-3 font-display text-[1.125rem] font-semibold leading-tight" style={{ height: `${ROW_REM}rem` }}>{t}</p>)}
          </motion.div>
          <span className="absolute inset-x-0 top-0 h-3 bg-linear-to-b from-surface-2 to-transparent" /><span className="absolute inset-x-0 bottom-0 h-3 bg-linear-to-t from-surface-2 to-transparent" />
        </div>
      ) : (
        <motion.h2 aria-hidden="true" initial={spin && !reduced ? { scale: 1.12 } : false} animate={{ scale: 1 }}
          className="flex items-center justify-center rounded-[1rem] bg-primary-soft px-3 py-2 font-display text-[1.3125rem] font-semibold leading-tight" style={{ minHeight: `${ROW_REM}rem` }}>{cat.text}</motion.h2>
      )}
      <p className={turning ? 'invisible mt-3 text-[0.9375rem] leading-snug' : 'mt-3 text-[0.9375rem] leading-snug text-ink-2'}>{cat.nudge}</p>
      {p.spinsLeft > 0 ? <Button size="sm" variant="ghost" icon={RotateCw} className="mt-2" disabled={turning} onClick={p.onSpinAgain}>{`Spin again (${p.spinsLeft} left)`}</Button> : null}
    </Card>
  );
}
