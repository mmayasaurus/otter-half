// Plays each side's biggest splash again (spec 3.7): mine first, a breath, then theirs.
import { useEffect, useRef, useState } from 'react';
import { motion, useInView } from 'motion/react';
import { RotateCcw } from 'lucide-react';
import { Button, SegmentedControl, cx } from '@/core/ui';
import { SwapBoard } from '@/kits/arcade-seaglass-kit';
import { useCalmEffects } from '@/kits/arcade-board-kit';
import { possessive, tide } from '../content';
import type { Splash } from '../rules/tideLog';

const LEAD_MS = 450;
const BETWEEN_MS = 800;

type Side = 'mine' | 'theirs';
export interface SplashSide {
  splash: Splash | null;
  caption: string;
}

const noMove = (): void => undefined;

export function CascadeReplay({ mine, theirs, partnerName, autoPlay }: {
  mine: SplashSide;
  /** Left out when only my own splash is shown (a free run, a sealed dip). */
  theirs?: SplashSide;
  partnerName: string;
  autoPlay: boolean;
}) {
  const calm = useCalmEffects();
  const [side, setSide] = useState<Side>('mine');
  /** Counts the plays; 0 is a still board. */
  const [run, setRun] = useState(0);
  const [phase, setPhase] = useState<'still' | 'before' | 'after'>('still');
  const tour = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const shown = side === 'mine' || !theirs ? mine : theirs;
  const { splash } = shown;

  const wait = (ms: number, fn: () => void): void => {
    clearTimeout(timer.current);
    timer.current = setTimeout(fn, ms);
  };
  const play = (which: Side): void => {
    setSide(which);
    setPhase('before');
    wait(LEAD_MS, () => { setRun((n) => n + 1); setPhase('after'); });
  };

  // On its own only once it has come into view: it often stands below the scores.
  const box = useRef<HTMLDivElement>(null);
  const inView = useInView(box, { once: true, amount: 0.6 });
  const first = useRef({ play, go: autoPlay && !calm });
  useEffect(() => {
    if (!inView || !first.current.go) return;
    first.current.go = false;
    tour.current = true;
    first.current.play('mine');
  }, [inView]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const done = (): void => {
    if (phase !== 'after') return;
    setPhase('still');
    if (!tour.current || side !== 'mine' || !theirs) return;
    tour.current = false;
    if (theirs.splash) wait(BETWEEN_MS, () => play('theirs'));
  };
  // A side without a log has nothing to act out: the tour goes on without it.
  useEffect(() => {
    if (phase === 'after' && !splash) done();
  });

  const pick = (which: Side): void => {
    first.current.go = false;
    tour.current = false;
    clearTimeout(timer.current);
    setSide(which);
    setPhase('still');
  };

  return (
    <div ref={box} className="flex flex-col items-center gap-3" data-testid="tot-replays">
      {theirs && (
        <SegmentedControl<Side>
          label={tide.whose} value={side} onChange={pick}
          options={[{ value: 'mine', label: tide.yours }, { value: 'theirs', label: possessive(partnerName) }]}
        />
      )}
      {splash && (
        <div className="w-full max-w-[300px]">
          <SwapBoard
            key={side} disabled hintAfterMs={null} onMove={noMove} onStepsDone={done}
            state={phase === 'before' ? splash.before : splash.after} steps={phase === 'after' ? splash.steps : undefined} stepsKey={run}
          />
        </div>
      )}
      <motion.p
        key={`${side}-${phase === 'still'}`} data-testid={`tot-splash-${side}`} role="status"
        className={cx('text-balance text-center', !splash && 'rounded-card bg-surface-2 px-4 py-6')}
        initial={calm ? { opacity: 0 } : { opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.2 }}
      >
        {shown.caption}
      </motion.p>
      {splash && (
        <Button size="sm" variant="secondary" icon={RotateCcw} disabled={phase !== 'still'} onClick={() => { tour.current = false; play(side); }}>
          {run === 0 ? tide.watch : tide.again}
        </Button>
      )}
    </div>
  );
}
